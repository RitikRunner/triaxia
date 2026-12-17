import { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';

interface PasteJsonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportJsonText: (jsonText: string) => void;
}

export function PasteJsonModal({
  isOpen,
  onClose,
  onImportJsonText,
}: PasteJsonModalProps) {
  const [rawText, setRawText] = useState('');

  if (!isOpen) {
    return null;
  }

  const handleImport = (e: React.FormEvent) => {
    e.preventDefault();
    onImportJsonText(rawText);
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Paste JSON">
      <div className="modal-card modal-wide">
        <div className="modal-header">
          <div>
            <h3>Import Template JSON</h3>
            <p>
              Paste a single template object or a JSON array matching{' '}
              <code>user_templates.json</code>.
            </p>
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

        <form onSubmit={handleImport} className="modal-body">
          <textarea
            className="field-textarea mono json-textarea"
            rows={14}
            placeholder='[{ "_id": "tpl_...", "name": "My Template", "blocks": [...], "styles": "..." }]'
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            autoFocus
          />

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!rawText.trim()}
            >
              Validate &amp; Load JSON
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ExportJsonModalProps {
  isOpen: boolean;
  title: string;
  filename: string;
  jsonString: string;
  onClose: () => void;
}

export function ExportJsonModal({
  isOpen,
  title,
  filename,
  jsonString,
  onClose,
}: ExportJsonModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) {
    return null;
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownload = () => {
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Export JSON">
      <div className="modal-card modal-wide">
        <div className="modal-header">
          <div>
            <h3>{title}</h3>
            <p>
              Schema-compliant JSON with updated timestamps, blocks, and CSS styles.
            </p>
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

        <div className="modal-body">
          <pre className="json-export-preview mono">{jsonString}</pre>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Close
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleCopy}>
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied JSON' : 'Copy to Clipboard'}
            </button>
            <button type="button" className="btn btn-accent" onClick={handleDownload}>
              <Download size={15} />
              Download {filename}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
