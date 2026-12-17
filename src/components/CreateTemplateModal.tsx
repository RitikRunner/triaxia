import { useState } from 'react';
import { X } from 'lucide-react';
import type { NewTemplateInput, TemplateStatus } from '../types/template';

interface CreateTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (input: NewTemplateInput) => void;
}

export function CreateTemplateModal({
  isOpen,
  onClose,
  onCreate,
}: CreateTemplateModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Marketing');
  const [tagsText, setTagsText] = useState('newsletter, promo');
  const [status, setStatus] = useState<TemplateStatus>('DRAFT');
  const [orgId, setOrgId] = useState('org_123456');
  const [folderId, setFolderId] = useState('folder_001');
  const [createdBy, setCreatedBy] = useState('user_789');
  const [starterPreset, setStarterPreset] =
    useState<NewTemplateInput['starterPreset']>('marketing');

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate({
      name: name.trim() || 'Untitled Campaign',
      description:
        description.trim() || 'Custom email template created from scratch.',
      category: category.trim() || 'Marketing',
      tags: tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      status,
      orgId,
      folderId,
      createdBy,
      starterPreset,
    });
    setName('');
    setDescription('');
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Create new template">
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <h3>Create New Email Template</h3>
            <p>Initialize metadata, starter blocks, and CSS styles.</p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <label className="field-label">
            <span>Template Name *</span>
            <input
              type="text"
              className="field-input"
              required
              placeholder="e.g., Spring Product Launch"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </label>

          <label className="field-label">
            <span>Description</span>
            <textarea
              className="field-textarea"
              rows={2}
              placeholder="Brief summary of this email template..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <div className="field-row-2">
            <label className="field-label">
              <span>Category</span>
              <input
                type="text"
                className="field-input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </label>

            <label className="field-label">
              <span>Status</span>
              <select
                className="field-input"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="DRAFT">DRAFT</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </label>
          </div>

          <label className="field-label">
            <span>Tags (comma separated)</span>
            <input
              type="text"
              className="field-input"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
            />
          </label>

          <div className="field-row-3">
            <label className="field-label">
              <span>Org ID</span>
              <input
                type="text"
                className="field-input mono"
                value={orgId}
                onChange={(e) => setOrgId(e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Folder ID</span>
              <input
                type="text"
                className="field-input mono"
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
              />
            </label>
            <label className="field-label">
              <span>Created By</span>
              <input
                type="text"
                className="field-input mono"
                value={createdBy}
                onChange={(e) => setCreatedBy(e.target.value)}
              />
            </label>
          </div>

          <div className="field-label">
            <span>Starting Layout</span>
            <div className="preset-grid">
              {[
                {
                  id: 'blank' as const,
                  title: 'Blank Canvas',
                  desc: '0 blocks — build purely via drag & drop',
                },
                {
                  id: 'marketing' as const,
                  title: 'Marketing Promo',
                  desc: 'Header, hero image, body, CTA button & footer',
                },
                {
                  id: 'newsletter' as const,
                  title: '2-Column Newsletter',
                  desc: 'Header, intro, 2 column blocks, CTA & footer',
                },
              ].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`preset-card ${starterPreset === preset.id ? 'active' : ''}`}
                  onClick={() => setStarterPreset(preset.id)}
                >
                  <strong>{preset.title}</strong>
                  <span>{preset.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Create Template
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
