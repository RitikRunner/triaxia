import { useMemo, useState } from 'react';
import { Braces, Check, Copy, Monitor, Shield, Smartphone } from 'lucide-react';
import type { EmailTemplate, PreviewViewport } from '../types/template';
import { buildEmailPreviewDocument } from '../utils/blockSerializer';
import { extractTemplateVariables } from '../utils/variables';

interface LivePreviewPaneProps {
  template: EmailTemplate | undefined;
  viewport: PreviewViewport;
  variablePreviewEnabled: boolean;
  sampleVariables: Record<string, string>;
  onChangeViewport: (viewport: PreviewViewport) => void;
  onToggleVariablePreview: () => void;
  onChangeSampleVariable: (key: string, value: string) => void;
}

export function LivePreviewPane({
  template,
  viewport,
  variablePreviewEnabled,
  sampleVariables,
  onChangeViewport,
  onToggleVariablePreview,
  onChangeSampleVariable,
}: LivePreviewPaneProps) {
  const [copiedHtml, setCopiedHtml] = useState(false);

  const detectedVariables = useMemo(() => {
    return template ? extractTemplateVariables(template) : [];
  }, [template]);

  const previewDoc = useMemo(() => {
    if (!template) {
      return '';
    }
    return buildEmailPreviewDocument(template, {
      interpolateVars: variablePreviewEnabled,
      sampleVariables,
      responsive: true,
    });
  }, [template, variablePreviewEnabled, sampleVariables]);

  const handleCopyHtml = async () => {
    if (!previewDoc) {
      return;
    }
    try {
      await navigator.clipboard.writeText(previewDoc);
      setCopiedHtml(true);
      setTimeout(() => setCopiedHtml(false), 1800);
    } catch {
      // Clipboard might be unavailable in restricted contexts
    }
  };

  return (
    <section className="panel panel-preview" aria-label="Live email preview">
      <div className="panel-header preview-header">
        <div>
          <h2>Live Preview</h2>
          <p className="panel-subtitle">
            <Shield size={12} className="inline-icon" />
            Sandboxed iframe
          </p>
        </div>

        <div className="preview-controls">
          <div className="segmented-control" role="group" aria-label="Preview width">
            <button
              type="button"
              className={`seg-btn ${viewport === 'desktop' ? 'active' : ''}`}
              onClick={() => onChangeViewport('desktop')}
              title="Desktop preview (640px)"
            >
              <Monitor size={14} />
              Desktop
            </button>
            <button
              type="button"
              className={`seg-btn ${viewport === 'mobile' ? 'active' : ''}`}
              onClick={() => onChangeViewport('mobile')}
              title="Mobile preview (375px)"
            >
              <Smartphone size={14} />
              Mobile
            </button>
          </div>

          <button
            type="button"
            className={`btn btn-xs ${variablePreviewEnabled ? 'btn-primary' : 'btn-ghost'}`}
            onClick={onToggleVariablePreview}
            title="Preview {{variable}} placeholders with sample values"
          >
            <Braces size={13} />
            Vars
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={handleCopyHtml}
            disabled={!template}
            title="Copy rendered HTML document"
          >
            {copiedHtml ? <Check size={13} /> : <Copy size={13} />}
            {copiedHtml ? 'Copied' : 'HTML'}
          </button>
        </div>
      </div>

      {variablePreviewEnabled && (
        <div className="variables-bar">
          <span className="variables-bar-label">Sample values:</span>
          {(detectedVariables.length > 0 ? detectedVariables : ['firstName']).map((key) => (
            <label key={key} className="var-chip-input">
              <span className="mono">{`{{${key}}}`}</span>
              <input
                type="text"
                value={sampleVariables[key] ?? ''}
                placeholder={key}
                onChange={(e) => onChangeSampleVariable(key, e.target.value)}
              />
            </label>
          ))}
        </div>
      )}

      <div className="preview-stage">
        {template ? (
          <div className={`preview-frame-shell viewport-${viewport}`}>
            <div className="preview-browser-bar">
              <span className="dot" />
              <span className="dot" />
              <span className="dot" />
              <span className="preview-subject">{template.name}</span>
              <span className="preview-width-badge">
                {viewport === 'desktop' ? '640px' : '375px'}
              </span>
            </div>
            <iframe
              sandbox=""
              title="Live Email Preview"
              srcDoc={previewDoc}
              className="preview-iframe"
            />
          </div>
        ) : (
          <div className="panel-body-empty">No template selected.</div>
        )}
      </div>
    </section>
  );
}
