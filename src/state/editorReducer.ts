import { arrayMove } from '@dnd-kit/sortable';
import type {
  BlockType,
  EmailBlock,
  EmailTemplate,
  PreviewViewport,
  RightPanelTab,
  TemplateStatus,
} from '../types/template';
import { createDefaultBlock, generateBlockId } from '../utils/defaults';
import { DEFAULT_SAMPLE_VARIABLES } from '../utils/variables';

export interface HistorySnapshot {
  templates: EmailTemplate[];
  activeTemplateId: string;
  selectedBlockId: string | null;
}

export interface EditorState {
  templates: EmailTemplate[];
  activeTemplateId: string;
  selectedBlockId: string | null;
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  lastCoalesceKey: string | null;
  lastCoalesceAt: number;
  previewViewport: PreviewViewport;
  rightTab: RightPanelTab;
  showPreviewPane: boolean;
  variablePreviewEnabled: boolean;
  sampleVariables: Record<string, string>;
}

export interface TemplateMetadataPatch {
  name?: string;
  description?: string;
  status?: TemplateStatus;
  orgId?: string;
  folderId?: string;
  assetId?: string;
  category?: string;
  tags?: string[];
  version?: string;
}

export type EditorAction =
  | { type: 'LOAD_TEMPLATES'; templates: EmailTemplate[]; selectId?: string }
  | { type: 'SELECT_TEMPLATE'; templateId: string }
  | { type: 'CREATE_TEMPLATE'; template: EmailTemplate }
  | { type: 'SELECT_BLOCK'; blockId: string | null }
  | { type: 'ADD_BLOCK'; blockType: BlockType; index?: number }
  | { type: 'REORDER_BLOCKS'; fromIndex: number; toIndex: number }
  | { type: 'DUPLICATE_BLOCK'; blockId: string }
  | { type: 'DELETE_BLOCK'; blockId: string }
  | {
      type: 'UPDATE_BLOCK';
      blockId: string;
      patch: Partial<Pick<EmailBlock, 'text' | 'alt'>>;
    }
  | { type: 'REPLACE_BLOCKS_FROM_HTML'; blocks: EmailBlock[] }
  | { type: 'UPDATE_STYLES'; styles: string }
  | { type: 'UPDATE_TEMPLATE_META'; patch: TemplateMetadataPatch }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'SET_PREVIEW_VIEWPORT'; viewport: PreviewViewport }
  | { type: 'SET_RIGHT_TAB'; tab: RightPanelTab }
  | { type: 'TOGGLE_PREVIEW_PANE'; show?: boolean }
  | { type: 'TOGGLE_VARIABLE_PREVIEW'; enabled?: boolean }
  | { type: 'SET_SAMPLE_VARIABLE'; key: string; value: string };

const MAX_HISTORY = 50;
const COALESCE_WINDOW_MS = 700;

export function createInitialEditorState(): EditorState {
  return {
    templates: [],
    activeTemplateId: '',
    selectedBlockId: null,
    past: [],
    future: [],
    lastCoalesceKey: null,
    lastCoalesceAt: 0,
    previewViewport: 'desktop',
    rightTab: 'inspector',
    showPreviewPane: true,
    variablePreviewEnabled: false,
    sampleVariables: { ...DEFAULT_SAMPLE_VARIABLES },
  };
}

export function getActiveTemplate(state: EditorState): EmailTemplate | undefined {
  return state.templates.find((tpl) => tpl._id === state.activeTemplateId) ?? state.templates[0];
}

function makeSnapshot(state: EditorState): HistorySnapshot {
  return {
    templates: state.templates,
    activeTemplateId: state.activeTemplateId,
    selectedBlockId: state.selectedBlockId,
  };
}

function pushHistory(
  state: EditorState,
  coalesceKey: string | null = null,
  now = Date.now()
): {
  past: HistorySnapshot[];
  future: HistorySnapshot[];
  lastCoalesceKey: string | null;
  lastCoalesceAt: number;
} {
  const shouldCoalesce =
    coalesceKey !== null &&
    state.lastCoalesceKey === coalesceKey &&
    now - state.lastCoalesceAt < COALESCE_WINDOW_MS;

  if (shouldCoalesce) {
    return {
      past: state.past,
      future: [],
      lastCoalesceKey: coalesceKey,
      lastCoalesceAt: now,
    };
  }

  const nextPast = [...state.past, makeSnapshot(state)].slice(-MAX_HISTORY);
  return {
    past: nextPast,
    future: [],
    lastCoalesceKey: coalesceKey,
    lastCoalesceAt: now,
  };
}

function updateActiveTemplate(
  state: EditorState,
  updater: (tpl: EmailTemplate) => EmailTemplate
): EmailTemplate[] {
  const nowIso = new Date().toISOString();
  return state.templates.map((tpl) => {
    if (tpl._id !== state.activeTemplateId) {
      return tpl;
    }
    const next = updater(tpl);
    return {
      ...next,
      updatedAt: { $date: nowIso },
      metadata: {
        ...next.metadata,
        updatedAt: { $date: nowIso },
      },
    };
  });
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'LOAD_TEMPLATES': {
      const nextActive =
        action.selectId && action.templates.some((t) => t._id === action.selectId)
          ? action.selectId
          : action.templates[0]?._id ?? '';
      const activeTpl = action.templates.find((t) => t._id === nextActive);
      return {
        ...state,
        templates: action.templates,
        activeTemplateId: nextActive,
        selectedBlockId: activeTpl?.blocks[0]?.id ?? null,
        past: [],
        future: [],
        lastCoalesceKey: null,
        lastCoalesceAt: 0,
      };
    }

    case 'SELECT_TEMPLATE': {
      const target = state.templates.find((t) => t._id === action.templateId);
      if (!target) {
        return state;
      }
      return {
        ...state,
        activeTemplateId: target._id,
        selectedBlockId: target.blocks[0]?.id ?? null,
        lastCoalesceKey: null,
      };
    }

    case 'CREATE_TEMPLATE': {
      const history = pushHistory(state);
      return {
        ...state,
        ...history,
        templates: [action.template, ...state.templates],
        activeTemplateId: action.template._id,
        selectedBlockId: action.template.blocks[0]?.id ?? null,
        rightTab: 'inspector',
      };
    }

    case 'SELECT_BLOCK':
      return {
        ...state,
        selectedBlockId: action.blockId,
      };

    case 'ADD_BLOCK': {
      const active = getActiveTemplate(state);
      if (!active) {
        return state;
      }
      const newBlock = createDefaultBlock(action.blockType);
      const history = pushHistory(state);
      const nextTemplates = updateActiveTemplate(state, (tpl) => {
        const blocks = [...tpl.blocks];
        const insertIndex =
          action.index !== undefined
            ? Math.max(0, Math.min(action.index, blocks.length))
            : blocks.length;
        blocks.splice(insertIndex, 0, newBlock);
        return { ...tpl, blocks };
      });
      return {
        ...state,
        ...history,
        templates: nextTemplates,
        selectedBlockId: newBlock.id,
      };
    }

    case 'REORDER_BLOCKS': {
      const active = getActiveTemplate(state);
      if (!active) {
        return state;
      }
      const { fromIndex, toIndex } = action;
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= active.blocks.length ||
        toIndex >= active.blocks.length
      ) {
        return state;
      }
      const history = pushHistory(state);
      const nextTemplates = updateActiveTemplate(state, (tpl) => ({
        ...tpl,
        blocks: arrayMove(tpl.blocks, fromIndex, toIndex),
      }));
      return {
        ...state,
        ...history,
        templates: nextTemplates,
      };
    }

    case 'DUPLICATE_BLOCK': {
      const active = getActiveTemplate(state);
      if (!active) {
        return state;
      }
      const index = active.blocks.findIndex((b) => b.id === action.blockId);
      if (index === -1) {
        return state;
      }
      const original = active.blocks[index];
      const duplicate: EmailBlock = {
        ...original,
        id: generateBlockId(),
      };
      const history = pushHistory(state);
      const nextTemplates = updateActiveTemplate(state, (tpl) => {
        const blocks = [...tpl.blocks];
        blocks.splice(index + 1, 0, duplicate);
        return { ...tpl, blocks };
      });
      return {
        ...state,
        ...history,
        templates: nextTemplates,
        selectedBlockId: duplicate.id,
      };
    }

    case 'DELETE_BLOCK': {
      const active = getActiveTemplate(state);
      if (!active) {
        return state;
      }
      const index = active.blocks.findIndex((b) => b.id === action.blockId);
      if (index === -1) {
        return state;
      }
      const history = pushHistory(state);
      const nextBlocks = active.blocks.filter((b) => b.id !== action.blockId);
      const nextSelected =
        state.selectedBlockId === action.blockId
          ? nextBlocks[Math.min(index, nextBlocks.length - 1)]?.id ?? null
          : state.selectedBlockId;

      const nextTemplates = updateActiveTemplate(state, (tpl) => ({
        ...tpl,
        blocks: nextBlocks,
      }));
      return {
        ...state,
        ...history,
        templates: nextTemplates,
        selectedBlockId: nextSelected,
      };
    }

    case 'UPDATE_BLOCK': {
      const active = getActiveTemplate(state);
      if (!active) {
        return state;
      }
      const history = pushHistory(state, `block:${action.blockId}`);
      const nextTemplates = updateActiveTemplate(state, (tpl) => ({
        ...tpl,
        blocks: tpl.blocks.map((blk) =>
          blk.id === action.blockId ? { ...blk, ...action.patch } : blk
        ),
      }));
      return {
        ...state,
        ...history,
        templates: nextTemplates,
      };
    }

    case 'REPLACE_BLOCKS_FROM_HTML': {
      const active = getActiveTemplate(state);
      if (!active) {
        return state;
      }
      const history = pushHistory(state, `html:${active._id}`);
      const nextSelected = action.blocks.some((b) => b.id === state.selectedBlockId)
        ? state.selectedBlockId
        : action.blocks[0]?.id ?? null;

      const nextTemplates = updateActiveTemplate(state, (tpl) => ({
        ...tpl,
        blocks: action.blocks,
      }));
      return {
        ...state,
        ...history,
        templates: nextTemplates,
        selectedBlockId: nextSelected,
      };
    }

    case 'UPDATE_STYLES': {
      const active = getActiveTemplate(state);
      if (!active) {
        return state;
      }
      const history = pushHistory(state, `styles:${active._id}`);
      const nextTemplates = updateActiveTemplate(state, (tpl) => ({
        ...tpl,
        styles: action.styles,
      }));
      return {
        ...state,
        ...history,
        templates: nextTemplates,
      };
    }

    case 'UPDATE_TEMPLATE_META': {
      const active = getActiveTemplate(state);
      if (!active) {
        return state;
      }
      const history = pushHistory(state, `meta:${active._id}`);
      const { patch } = action;
      const nextTemplates = updateActiveTemplate(state, (tpl) => ({
        ...tpl,
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.description !== undefined ? { description: patch.description } : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.orgId !== undefined ? { orgId: patch.orgId } : {}),
        ...(patch.folderId !== undefined ? { folderId: patch.folderId } : {}),
        ...(patch.assetId !== undefined ? { assetId: patch.assetId || undefined } : {}),
        ...(patch.version !== undefined
          ? { version: { $numberLong: patch.version || '1' } }
          : {}),
        metadata: {
          ...tpl.metadata,
          ...(patch.category !== undefined ? { category: patch.category } : {}),
          ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
          ...(patch.orgId !== undefined
            ? { ownership: { ...tpl.metadata.ownership, orgId: patch.orgId } }
            : {}),
        },
      }));
      return {
        ...state,
        ...history,
        templates: nextTemplates,
      };
    }

    case 'UNDO': {
      if (state.past.length === 0) {
        return state;
      }
      const previous = state.past[state.past.length - 1];
      const nextPast = state.past.slice(0, -1);
      const nextFuture = [makeSnapshot(state), ...state.future].slice(0, MAX_HISTORY);
      return {
        ...state,
        templates: previous.templates,
        activeTemplateId: previous.activeTemplateId,
        selectedBlockId: previous.selectedBlockId,
        past: nextPast,
        future: nextFuture,
        lastCoalesceKey: null,
      };
    }

    case 'REDO': {
      if (state.future.length === 0) {
        return state;
      }
      const next = state.future[0];
      const nextFuture = state.future.slice(1);
      const nextPast = [...state.past, makeSnapshot(state)].slice(-MAX_HISTORY);
      return {
        ...state,
        templates: next.templates,
        activeTemplateId: next.activeTemplateId,
        selectedBlockId: next.selectedBlockId,
        past: nextPast,
        future: nextFuture,
        lastCoalesceKey: null,
      };
    }

    case 'SET_PREVIEW_VIEWPORT':
      return { ...state, previewViewport: action.viewport };

    case 'SET_RIGHT_TAB':
      return { ...state, rightTab: action.tab };

    case 'TOGGLE_PREVIEW_PANE':
      return {
        ...state,
        showPreviewPane:
          action.show !== undefined ? action.show : !state.showPreviewPane,
      };

    case 'TOGGLE_VARIABLE_PREVIEW':
      return {
        ...state,
        variablePreviewEnabled:
          action.enabled !== undefined
            ? action.enabled
            : !state.variablePreviewEnabled,
      };

    case 'SET_SAMPLE_VARIABLE':
      return {
        ...state,
        sampleVariables: {
          ...state.sampleVariables,
          [action.key]: action.value,
        },
      };
  }
}
