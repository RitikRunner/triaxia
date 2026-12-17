import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { Code2, Settings, SlidersHorizontal } from 'lucide-react';
import { ComponentPalette, getBlockTypeIcon } from './components/ComponentPalette';
import { CodeEditorPanel } from './components/CodeEditorPanel';
import { CreateTemplateModal } from './components/CreateTemplateModal';
import { EmailCanvas } from './components/EmailCanvas';
import { HeaderBar } from './components/HeaderBar';
import { ExportJsonModal, PasteJsonModal } from './components/JsonModals';
import { LivePreviewPane } from './components/LivePreviewPane';
import { PropertiesPanel } from './components/PropertiesPanel';
import { ToastBanner } from './components/ToastBanner';
import {
  createInitialEditorState,
  editorReducer,
  getActiveTemplate,
} from './state/editorReducer';
import type {
  BlockType,
  EmailBlock,
  NewTemplateInput,
  ToastNotification,
} from './types/template';
import { createNewTemplate, PALETTE_ITEMS } from './utils/defaults';
import {
  exportAllTemplatesToJsonString,
  exportTemplateToJsonString,
  parseTemplatesJson,
} from './utils/jsonSchema';

const STORAGE_KEY = 'triaxia_email_studio_templates_v1';

interface ActiveDragState {
  source: 'palette' | 'canvas';
  blockType: BlockType;
  label: string;
}

export function App() {
  const [state, dispatch] = useReducer(editorReducer, undefined, createInitialEditorState);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [exportModalState, setExportModalState] = useState<{
    open: boolean;
    title: string;
    filename: string;
    json: string;
  }>({ open: false, title: '', filename: 'template.json', json: '' });
  const [activeDrag, setActiveDrag] = useState<ActiveDragState | null>(null);
  const [overBlockId, setOverBlockId] = useState<string | null>(null);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);

  const pushToast = useCallback(
    (kind: ToastNotification['kind'], title: string, detail?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, kind, title, detail }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5500);
    },
    []
  );

  const loadBundledSamples = useCallback(
    async (announce = false) => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}user_templates.json`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status} while loading user_templates.json`);
        }
        const rawText = await res.text();
        const { templates, warnings } = parseTemplatesJson(rawText);
        dispatch({ type: 'LOAD_TEMPLATES', templates });

        if (warnings.length > 0) {
          pushToast('warning', 'Loaded templates with warnings', warnings[0]);
        } else if (announce) {
          pushToast(
            'success',
            'Sample templates restored',
            `Loaded ${templates.length} templates from user_templates.json.`
          );
        }
      } catch (err) {
        pushToast(
          'error',
          'Failed to load sample templates',
          err instanceof Error ? err.message : 'Unknown error'
        );
      } finally {
        setIsLoadingInitial(false);
      }
    },
    [pushToast]
  );

  // Initial load from localStorage (if present) or bundled public/user_templates.json
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const { templates } = parseTemplatesJson(saved);
        dispatch({ type: 'LOAD_TEMPLATES', templates });
        setIsLoadingInitial(false);
        return;
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
    void loadBundledSamples(false);
  }, [loadBundledSamples]);

  // Persist working templates locally
  useEffect(() => {
    if (isLoadingInitial || state.templates.length === 0) {
      return;
    }
    try {
      const serialized = exportAllTemplatesToJsonString(state.templates, {
        pretty: false,
        touchUpdatedAt: false,
      });
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota errors
    }
  }, [state.templates, isLoadingInitial]);

  // Global Undo / Redo keyboard shortcuts (outside editable inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.closest('.cm-editor'))
      ) {
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      if (!mod) {
        return;
      }

      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        dispatch({ type: 'UNDO' });
      } else if (
        (e.key.toLowerCase() === 'z' && e.shiftKey) ||
        e.key.toLowerCase() === 'y'
      ) {
        e.preventDefault();
        dispatch({ type: 'REDO' });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeTemplate = useMemo(() => getActiveTemplate(state), [state]);
  const selectedBlock = useMemo<EmailBlock | undefined>(() => {
    if (!activeTemplate || !state.selectedBlockId) {
      return undefined;
    }
    return activeTemplate.blocks.find((b) => b.id === state.selectedBlockId);
  }, [activeTemplate, state.selectedBlockId]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current as
      | { source: 'palette'; blockType: BlockType }
      | { source: 'canvas'; block: EmailBlock }
      | undefined;

    if (!data) {
      return;
    }

    if (data.source === 'palette') {
      const def = PALETTE_ITEMS.find((p) => p.type === data.blockType);
      setActiveDrag({
        source: 'palette',
        blockType: data.blockType,
        label: def?.label ?? data.blockType,
      });
    } else if (data.source === 'canvas') {
      const def = PALETTE_ITEMS.find((p) => p.type === data.block.type);
      setActiveDrag({
        source: 'canvas',
        blockType: data.block.type,
        label: def?.label ?? data.block.type,
      });
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    setOverBlockId(event.over ? String(event.over.id) : null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDrag(null);
    setOverBlockId(null);

    if (!over || !activeTemplate) {
      return;
    }

    const activeData = active.data.current as
      | { source: 'palette'; blockType: BlockType }
      | { source: 'canvas'; block: EmailBlock }
      | undefined;

    if (!activeData) {
      return;
    }

    if (activeData.source === 'palette') {
      const overId = String(over.id);
      if (overId === 'email-canvas-dropzone') {
        dispatch({ type: 'ADD_BLOCK', blockType: activeData.blockType });
        return;
      }

      const targetIndex = activeTemplate.blocks.findIndex((b) => b.id === overId);
      dispatch({
        type: 'ADD_BLOCK',
        blockType: activeData.blockType,
        index: targetIndex >= 0 ? targetIndex : activeTemplate.blocks.length,
      });
      return;
    }

    if (activeData.source === 'canvas') {
      const overId = String(over.id);
      if (active.id === overId) {
        return;
      }
      const fromIndex = activeTemplate.blocks.findIndex((b) => b.id === active.id);
      const toIndex =
        overId === 'email-canvas-dropzone'
          ? activeTemplate.blocks.length - 1
          : activeTemplate.blocks.findIndex((b) => b.id === overId);

      if (fromIndex !== -1 && toIndex !== -1 && fromIndex !== toIndex) {
        dispatch({ type: 'REORDER_BLOCKS', fromIndex, toIndex });
      }
    }
  };

  const handleImportJsonText = (rawJson: string) => {
    try {
      const { templates, warnings } = parseTemplatesJson(rawJson);
      dispatch({ type: 'LOAD_TEMPLATES', templates });
      if (warnings.length > 0) {
        pushToast(
          'warning',
          `Imported ${templates.length} template(s) with ${warnings.length} warning(s)`,
          warnings[0]
        );
      } else {
        pushToast(
          'success',
          'JSON imported successfully',
          `Loaded ${templates.length} template(s).`
        );
      }
    } catch (err) {
      pushToast(
        'error',
        'Invalid JSON input',
        err instanceof Error ? err.message : 'Unable to parse JSON.'
      );
    }
  };

  const handleImportJsonFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handleImportJsonText(reader.result);
      }
    };
    reader.onerror = () => {
      pushToast('error', 'Failed to read file', file.name);
    };
    reader.readAsText(file);
  };

  const handleCreateTemplate = (input: NewTemplateInput) => {
    const newTpl = createNewTemplate(input);
    dispatch({ type: 'CREATE_TEMPLATE', template: newTpl });
    pushToast('success', 'Created new template', `"${newTpl.name}" is ready for editing.`);
  };

  const handleExportCurrent = () => {
    if (!activeTemplate) {
      return;
    }
    const slug = activeTemplate.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    setExportModalState({
      open: true,
      title: `Export "${activeTemplate.name}"`,
      filename: `${slug || activeTemplate._id}.json`,
      json: exportTemplateToJsonString(activeTemplate, {
        pretty: true,
        touchUpdatedAt: true,
      }),
    });
  };

  const handleExportAll = () => {
    setExportModalState({
      open: true,
      title: `Export All Templates (${state.templates.length})`,
      filename: 'user_templates.json',
      json: exportAllTemplatesToJsonString(state.templates, {
        pretty: true,
        touchUpdatedAt: false,
      }),
    });
  };

  return (
    <div className="app-shell">
      <HeaderBar
        templates={state.templates}
        activeTemplate={activeTemplate}
        canUndo={state.past.length > 0}
        canRedo={state.future.length > 0}
        showPreviewPane={state.showPreviewPane}
        onSelectTemplate={(templateId) =>
          dispatch({ type: 'SELECT_TEMPLATE', templateId })
        }
        onOpenCreateModal={() => setCreateModalOpen(true)}
        onImportJsonFile={handleImportJsonFile}
        onOpenPasteJsonModal={() => setPasteModalOpen(true)}
        onExportCurrentJson={handleExportCurrent}
        onExportAllJson={handleExportAll}
        onUndo={() => dispatch({ type: 'UNDO' })}
        onRedo={() => dispatch({ type: 'REDO' })}
        onTogglePreview={() => dispatch({ type: 'TOGGLE_PREVIEW_PANE' })}
        onResetSamples={() => {
          localStorage.removeItem(STORAGE_KEY);
          void loadBundledSamples(true);
        }}
      />

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <main
          className={`workspace-grid ${state.showPreviewPane ? 'with-preview' : 'no-preview'}`}
        >
          <ComponentPalette
            onQuickAdd={(blockType) => dispatch({ type: 'ADD_BLOCK', blockType })}
          />

          <EmailCanvas
            template={activeTemplate}
            selectedBlockId={state.selectedBlockId}
            overBlockId={overBlockId}
            isPaletteDragging={activeDrag?.source === 'palette'}
            variablePreviewEnabled={state.variablePreviewEnabled}
            sampleVariables={state.sampleVariables}
            onSelectBlock={(blockId) => dispatch({ type: 'SELECT_BLOCK', blockId })}
            onMoveBlock={(fromIndex, toIndex) =>
              dispatch({ type: 'REORDER_BLOCKS', fromIndex, toIndex })
            }
            onDuplicateBlock={(blockId) =>
              dispatch({ type: 'DUPLICATE_BLOCK', blockId })
            }
            onDeleteBlock={(blockId) => dispatch({ type: 'DELETE_BLOCK', blockId })}
            onQuickAdd={(blockType) => dispatch({ type: 'ADD_BLOCK', blockType })}
          />

          <aside className="panel panel-right" aria-label="Properties and code editor">
            <div className="right-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={state.rightTab === 'inspector'}
                className={`right-tab ${state.rightTab === 'inspector' ? 'active' : ''}`}
                onClick={() => dispatch({ type: 'SET_RIGHT_TAB', tab: 'inspector' })}
              >
                <SlidersHorizontal size={14} />
                Block
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={state.rightTab === 'code'}
                className={`right-tab ${state.rightTab === 'code' ? 'active' : ''}`}
                onClick={() => dispatch({ type: 'SET_RIGHT_TAB', tab: 'code' })}
              >
                <Code2 size={14} />
                HTML / CSS
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={state.rightTab === 'metadata'}
                className={`right-tab ${state.rightTab === 'metadata' ? 'active' : ''}`}
                onClick={() => dispatch({ type: 'SET_RIGHT_TAB', tab: 'metadata' })}
              >
                <Settings size={14} />
                Template
              </button>
            </div>

            <div className="right-tab-body">
              {state.rightTab === 'code' ? (
                <CodeEditorPanel
                  template={activeTemplate}
                  onReplaceBlocksFromHtml={(blocks) =>
                    dispatch({ type: 'REPLACE_BLOCKS_FROM_HTML', blocks })
                  }
                  onUpdateStyles={(styles) =>
                    dispatch({ type: 'UPDATE_STYLES', styles })
                  }
                />
              ) : (
                <PropertiesPanel
                  mode={state.rightTab}
                  template={activeTemplate}
                  selectedBlock={selectedBlock}
                  onUpdateBlock={(blockId, patch) =>
                    dispatch({ type: 'UPDATE_BLOCK', blockId, patch })
                  }
                  onUpdateTemplateMeta={(patch) =>
                    dispatch({ type: 'UPDATE_TEMPLATE_META', patch })
                  }
                  onSwitchToCodeTab={() =>
                    dispatch({ type: 'SET_RIGHT_TAB', tab: 'code' })
                  }
                />
              )}
            </div>
          </aside>

          {state.showPreviewPane && (
            <LivePreviewPane
              template={activeTemplate}
              viewport={state.previewViewport}
              variablePreviewEnabled={state.variablePreviewEnabled}
              sampleVariables={state.sampleVariables}
              onChangeViewport={(viewport) =>
                dispatch({ type: 'SET_PREVIEW_VIEWPORT', viewport })
              }
              onToggleVariablePreview={() =>
                dispatch({ type: 'TOGGLE_VARIABLE_PREVIEW' })
              }
              onChangeSampleVariable={(key, value) =>
                dispatch({ type: 'SET_SAMPLE_VARIABLE', key, value })
              }
            />
          )}
        </main>

        <DragOverlay>
          {activeDrag ? (
            <div className="drag-overlay-pill">
              {getBlockTypeIcon(activeDrag.blockType)}
              <span>{activeDrag.label}</span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <CreateTemplateModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onCreate={handleCreateTemplate}
      />

      <PasteJsonModal
        isOpen={pasteModalOpen}
        onClose={() => setPasteModalOpen(false)}
        onImportJsonText={handleImportJsonText}
      />

      <ExportJsonModal
        isOpen={exportModalState.open}
        title={exportModalState.title}
        filename={exportModalState.filename}
        jsonString={exportModalState.json}
        onClose={() => setExportModalState((prev) => ({ ...prev, open: false }))}
      />

      <ToastBanner
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;
