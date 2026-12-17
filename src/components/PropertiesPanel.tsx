import { useRef } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { html as htmlLang } from '@codemirror/lang-html';
import { ImagePlus, ShieldCheck, Sparkles, Tag } from 'lucide-react';
import type { EmailBlock, EmailTemplate } from '../types/template';
import type { TemplateMetadataPatch } from '../state/editorReducer';
import { DEFAULT_SAMPLE_IMAGE_URL } from '../utils/defaults';
import { formatButtonText, parseButtonText } from '../utils/jsonSchema';
import { sanitizeUrl } from '../utils/sanitizer';

interface PropertiesPanelProps {
  mode: 'inspector' | 'metadata';
  template: EmailTemplate | undefined;
  selectedBlock: EmailBlock | undefined;
  onUpdateBlock: (blockId: string, patch: Partial<Pick<EmailBlock, 'text' | 'alt'>>) => void;
  onUpdateTemplateMeta: (patch: TemplateMetadataPatch) => void;
  onSwitchToCodeTab: () => void;
}

export function PropertiesPanel({
  mode,
  template,
  selectedBlock,
  onUpdateBlock,
  onUpdateTemplateMeta,
  onSwitchToCodeTab,
}: PropertiesPanelProps) {
  const imageUploadRef = useRef<HTMLInputElement>(null);

  if (!template) {
    return (
      <div className="panel-body-empty">
        <p>Select or create a template to inspect its properties.</p>
      </div>
    );
  }

  if (mode === 'metadata') {
    return (
      <div className="inspector-scroll">
        <div className="inspector-section">
          <h3>Template Identity</h3>

          <label className="field-label">
            <span>Template Name</span>
            <input
              type="text"
              className="field-input"
              value={template.name}
              onChange={(e) => onUpdateTemplateMeta({ name: e.target.value })}
            />
          </label>

          <label className="field-label">
            <span>Description</span>
            <textarea
              className="field-textarea"
              rows={3}
              value={template.description}
              onChange={(e) => onUpdateTemplateMeta({ description: e.target.value })}
            />
          </label>

          <div className="field-row-2">
            <label className="field-label">
              <span>Status</span>
              <select
                className="field-input"
                value={template.status}
                onChange={(e) => onUpdateTemplateMeta({ status: e.target.value })}
              >
                <option value="DRAFT">DRAFT</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </label>

            <label className="field-label">
              <span>Version ($numberLong)</span>
              <input
                type="text"
                className="field-input"
                value={template.version.$numberLong}
                onChange={(e) =>
                  onUpdateTemplateMeta({ version: e.target.value.replace(/[^\d]/g, '') })
                }
              />
            </label>
          </div>
        </div>

        <div className="inspector-section">
          <h3>Metadata &amp; Organization</h3>

          <label className="field-label">
            <span>Category</span>
            <input
              type="text"
              className="field-input"
              value={template.metadata.category}
              onChange={(e) => onUpdateTemplateMeta({ category: e.target.value })}
            />
          </label>

          <label className="field-label">
            <span>Tags (comma separated)</span>
            <div className="input-with-icon">
              <Tag size={14} />
              <input
                type="text"
                className="field-input"
                value={template.metadata.tags.join(', ')}
                onChange={(e) =>
                  onUpdateTemplateMeta({
                    tags: e.target.value
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean),
                  })
                }
              />
            </div>
          </label>

          <div className="field-row-2">
            <label className="field-label">
              <span>Organization ID</span>
              <input
                type="text"
                className="field-input mono"
                value={template.orgId}
                onChange={(e) => onUpdateTemplateMeta({ orgId: e.target.value })}
              />
            </label>

            <label className="field-label">
              <span>Folder ID</span>
              <input
                type="text"
                className="field-input mono"
                value={template.folderId}
                onChange={(e) => onUpdateTemplateMeta({ folderId: e.target.value })}
              />
            </label>
          </div>

          <label className="field-label">
            <span>Asset ID (optional)</span>
            <input
              type="text"
              className="field-input mono"
              value={template.assetId ?? ''}
              placeholder="asset_..."
              onChange={(e) => onUpdateTemplateMeta({ assetId: e.target.value })}
            />
          </label>
        </div>

        <div className="inspector-section muted-meta">
          <h3>System Timestamps</h3>
          <div className="kv-row">
            <span>Template ID</span>
            <code className="mono">{template._id}</code>
          </div>
          <div className="kv-row">
            <span>Created At</span>
            <code className="mono">{template.createdAt.$date}</code>
          </div>
          <div className="kv-row">
            <span>Updated At</span>
            <code className="mono">{template.updatedAt.$date}</code>
          </div>
        </div>
      </div>
    );
  }

  if (!selectedBlock) {
    return (
      <div className="panel-body-empty">
        <p>Click any block in the Visual Canvas to edit its properties.</p>
      </div>
    );
  }

  const insertVariable = (token: string) => {
    const nextText = selectedBlock.text
      ? `${selectedBlock.text} ${token}`
      : token;
    onUpdateBlock(selectedBlock.id, { text: nextText });
  };

  const handleImageFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateBlock(selectedBlock.id, {
          text: reader.result,
          alt: selectedBlock.alt || file.name.replace(/\.[^.]+$/, ''),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="inspector-scroll">
      <div className="inspector-section">
        <div className="inspector-block-badge">
          <span>Selected Block</span>
          <strong className="mono">{selectedBlock.type}</strong>
        </div>

        {(selectedBlock.type === 'header' ||
          selectedBlock.type === 'paragraph' ||
          selectedBlock.type === 'column') && (
          <>
            <label className="field-label">
              <span>
                {selectedBlock.type === 'header'
                  ? 'Headline Text'
                  : selectedBlock.type === 'column'
                    ? 'Column Content'
                    : 'Paragraph Text'}
              </span>
              <textarea
                className="field-textarea"
                rows={selectedBlock.type === 'header' ? 3 : 5}
                value={selectedBlock.text}
                onChange={(e) =>
                  onUpdateBlock(selectedBlock.id, { text: e.target.value })
                }
                placeholder="Enter text..."
              />
            </label>

            <div className="variable-chips">
              <span className="chips-label">Insert variable:</span>
              {['{{firstName}}', '{{lastName}}', '{{company}}'].map((token) => (
                <button
                  key={token}
                  type="button"
                  className="chip-btn mono"
                  onClick={() => insertVariable(token)}
                >
                  {token}
                </button>
              ))}
            </div>
          </>
        )}

        {selectedBlock.type === 'image' && (
          <>
            <label className="field-label">
              <span>Image Source URL</span>
              <input
                type="url"
                className="field-input mono"
                value={selectedBlock.text}
                onChange={(e) =>
                  onUpdateBlock(selectedBlock.id, { text: e.target.value })
                }
                placeholder="https://example.com/banner.png"
              />
            </label>

            <label className="field-label">
              <span>Alt Text (for HTML &amp; Preview)</span>
              <input
                type="text"
                className="field-input"
                value={selectedBlock.alt ?? ''}
                onChange={(e) =>
                  onUpdateBlock(selectedBlock.id, { alt: e.target.value })
                }
                placeholder="Describe image for accessibility"
              />
            </label>

            <div className="image-helper-actions">
              <input
                ref={imageUploadRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    handleImageFileSelect(file);
                    e.target.value = '';
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => imageUploadRef.current?.click()}
              >
                <ImagePlus size={14} />
                Upload Image
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  onUpdateBlock(selectedBlock.id, {
                    text: DEFAULT_SAMPLE_IMAGE_URL,
                    alt: selectedBlock.alt || 'Campaign Banner',
                  })
                }
              >
                <Sparkles size={14} />
                Use Sample Banner
              </button>
            </div>
            <p className="field-hint">
              JSON export preserves the URL in <code>block.text</code> per the supplied schema.
            </p>
          </>
        )}

        {selectedBlock.type === 'button' && (() => {
          const { label, url } = parseButtonText(selectedBlock.text);
          const safePreviewUrl = sanitizeUrl(url, { allowDataImage: false, fallback: '' });
          return (
            <>
              <label className="field-label">
                <span>Button Label</span>
                <input
                  type="text"
                  className="field-input"
                  value={label}
                  onChange={(e) =>
                    onUpdateBlock(selectedBlock.id, {
                      text: formatButtonText(e.target.value, url),
                    })
                  }
                  placeholder="Read More"
                />
              </label>

              <label className="field-label">
                <span>Destination URL</span>
                <input
                  type="url"
                  className="field-input mono"
                  value={url}
                  onChange={(e) =>
                    onUpdateBlock(selectedBlock.id, {
                      text: formatButtonText(label, e.target.value),
                    })
                  }
                  placeholder="https://www.example.com"
                />
              </label>

              {!safePreviewUrl && url && (
                <div className="inline-warning">
                  URL protocol is unsafe or invalid; preview links fall back to <code>#</code>.
                </div>
              )}

              <div className="schema-preview-box">
                <span>Stored JSON value (<code>Label|URL</code>)</span>
                <code className="mono">{selectedBlock.text}</code>
              </div>
            </>
          );
        })()}

        {selectedBlock.type === 'divider' && (
          <div className="divider-inspector-note">
            <p>
              Divider renders as <code>&lt;div class=&quot;divider&quot;&gt;&lt;/div&gt;</code>{' '}
              with an empty <code>text</code> field in JSON.
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onSwitchToCodeTab}
            >
              Customize .divider in CSS
            </button>
          </div>
        )}

        {selectedBlock.type === 'rawHtml' && (
          <div className="rawhtml-inspector">
            <div className="field-label-row">
              <span>HTML Content</span>
              <span className="security-pill">
                <ShieldCheck size={12} />
                DOMPurify Sanitized
              </span>
            </div>
            <div className="codemirror-mini-wrap">
              <CodeMirror
                value={selectedBlock.text}
                height="240px"
                extensions={[htmlLang()]}
                onChange={(val) => onUpdateBlock(selectedBlock.id, { text: val })}
                basicSetup={{
                  lineNumbers: true,
                  foldGutter: false,
                  highlightActiveLine: true,
                }}
              />
            </div>
            <p className="field-hint">
              Scripts, event handlers (<code>onerror</code>, <code>onclick</code>), and{' '}
              <code>javascript:</code> URIs are automatically stripped in preview.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
