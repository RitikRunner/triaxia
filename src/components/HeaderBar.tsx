import { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Mail,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Undo2,
  Upload,
} from 'lucide-react';
import type { EmailTemplate } from '../types/template';

interface HeaderBarProps {
  templates: EmailTemplate[];
  activeTemplate: EmailTemplate | undefined;
  canUndo: boolean;
  canRedo: boolean;
  showPreviewPane: boolean;
  onSelectTemplate: (templateId: string) => void;
  onOpenCreateModal: () => void;
  onImportJsonFile: (file: File) => void;
  onOpenPasteJsonModal: () => void;
  onExportCurrentJson: () => void;
  onExportAllJson: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onTogglePreview: () => void;
  onResetSamples: () => void;
}

export function HeaderBar({
  templates,
  activeTemplate,
  canUndo,
  canRedo,
  showPreviewPane,
  onSelectTemplate,
  onOpenCreateModal,
  onImportJsonFile,
  onOpenPasteJsonModal,
  onExportCurrentJson,
  onExportAllJson,
  onUndo,
  onRedo,
  onTogglePreview,
  onResetSamples,
}: HeaderBarProps) {
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const statuses = useMemo(() => {
    const unique = new Set<string>(templates.map((t) => t.status));
    return ['ALL', ...Array.from(unique)];
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return templates.filter((tpl) => {
      const matchesStatus = statusFilter === 'ALL' || tpl.status === statusFilter;
      const matchesSearch =
        !q ||
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl._id.toLowerCase().includes(q) ||
        tpl.metadata.tags.some((tag) => tag.toLowerCase().includes(q));
      return matchesStatus && matchesSearch;
    });
  }, [templates, searchQuery, statusFilter]);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand">
          <span className="brand-icon">
            <Mail size={18} />
          </span>
          <div>
            <span className="brand-name">Triaxia Studio</span>
            <span className="brand-sub">Email Template Builder</span>
          </div>
        </div>

        <div className="template-picker-wrap">
          <button
            type="button"
            className="template-picker-trigger"
            onClick={() => setSelectorOpen((prev) => !prev)}
            aria-expanded={selectorOpen}
            aria-label="Select template"
          >
            <div className="template-picker-text">
              <span className="template-picker-name">
                {activeTemplate ? activeTemplate.name : 'No templates loaded'}
              </span>
              {activeTemplate && (
                <span className={`status-pill status-${activeTemplate.status.toLowerCase()}`}>
                  {activeTemplate.status}
                </span>
              )}
            </div>
            <ChevronDown size={16} />
          </button>

          {selectorOpen && (
            <>
              <div
                className="popover-backdrop"
                onClick={() => setSelectorOpen(false)}
                aria-hidden="true"
              />
              <div className="template-popover" role="dialog" aria-label="Template selector">
                <div className="template-popover-search">
                  <Search size={14} />
                  <input
                    type="text"
                    placeholder="Search templates, tags, or ID..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    autoFocus
                  />
                </div>

                <div className="template-popover-filters">
                  {statuses.map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={`filter-chip ${statusFilter === st ? 'active' : ''}`}
                      onClick={() => setStatusFilter(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>

                <div className="template-popover-list">
                  {filteredTemplates.length === 0 ? (
                    <div className="empty-filter">No matching templates.</div>
                  ) : (
                    filteredTemplates.map((tpl) => {
                      const isActive = tpl._id === activeTemplate?._id;
                      return (
                        <button
                          key={tpl._id}
                          type="button"
                          className={`template-option ${isActive ? 'active' : ''}`}
                          onClick={() => {
                            onSelectTemplate(tpl._id);
                            setSelectorOpen(false);
                          }}
                        >
                          <div className="template-option-top">
                            <span className="template-option-name">{tpl.name}</span>
                            <span
                              className={`status-pill status-${tpl.status.toLowerCase()}`}
                            >
                              {tpl.status}
                            </span>
                          </div>
                          <div className="template-option-meta">
                            <span>{tpl.blocks.length} blocks</span>
                            <span>•</span>
                            <span className="mono">{tpl._id.slice(0, 14)}…</span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          className="btn btn-primary"
          onClick={onOpenCreateModal}
        >
          <Plus size={15} />
          New Template
        </button>
      </div>

      <div className="topbar-actions">
        <div className="btn-group" aria-label="History controls">
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl/Cmd + Z)"
            aria-label="Undo"
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl/Cmd + Shift + Z)"
            aria-label="Redo"
          >
            <Redo2 size={16} />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onImportJsonFile(file);
              e.target.value = '';
            }
          }}
        />

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => fileInputRef.current?.click()}
          title="Load templates from a JSON file"
        >
          <Upload size={15} />
          Import JSON
        </button>

        <button
          type="button"
          className="btn btn-ghost"
          onClick={onOpenPasteJsonModal}
          title="Paste or inspect raw JSON"
        >
          <FileJson size={15} />
          Paste JSON
        </button>

        <button
          type="button"
          className="btn btn-ghost"
          onClick={onResetSamples}
          title="Reload original user_templates.json"
        >
          <RotateCcw size={15} />
          Reset Samples
        </button>

        <button
          type="button"
          className="btn btn-ghost"
          onClick={onTogglePreview}
          title={showPreviewPane ? 'Hide live preview pane' : 'Show live preview pane'}
        >
          {showPreviewPane ? <EyeOff size={15} /> : <Eye size={15} />}
          {showPreviewPane ? 'Hide Preview' : 'Show Preview'}
        </button>

        <div className="btn-group">
          <button
            type="button"
            className="btn btn-accent"
            onClick={onExportCurrentJson}
            disabled={!activeTemplate}
            title="Export active template as JSON"
          >
            <Download size={15} />
            Export JSON
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onExportAllJson}
            disabled={templates.length === 0}
            title="Download all templates as JSON array"
          >
            All ({templates.length})
          </button>
        </div>
      </div>
    </header>
  );
}
