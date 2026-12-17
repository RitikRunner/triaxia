import { useEffect, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { html as htmlLang } from '@codemirror/lang-html';
import { css as cssLang } from '@codemirror/lang-css';
import { AlertTriangle, CheckCircle2, Code2, Paintbrush } from 'lucide-react';
import type { CodeEditorTab, EmailBlock, EmailTemplate } from '../types/template';
import { blocksToHtml, htmlToBlocks } from '../utils/blockSerializer';

interface CodeEditorPanelProps {
  template: EmailTemplate | undefined;
  onReplaceBlocksFromHtml: (blocks: EmailBlock[]) => void;
  onUpdateStyles: (styles: string) => void;
}

export function CodeEditorPanel({
  template,
  onReplaceBlocksFromHtml,
  onUpdateStyles,
}: CodeEditorPanelProps) {
  const [activeCodeTab, setActiveCodeTab] = useState<CodeEditorTab>('html');
  const [htmlDraft, setHtmlDraft] = useState('');
  const [syncWarning, setSyncWarning] = useState<string | null>(null);
  const isEditingHtmlRef = useRef(false);
  const lastTemplateIdRef = useRef<string>('');

  // Keep HTML editor text synced when visual blocks or active template change externally.
  useEffect(() => {
    if (!template) {
      setHtmlDraft('');
      return;
    }

    const templateChanged = lastTemplateIdRef.current !== template._id;
    lastTemplateIdRef.current = template._id;

    if (templateChanged || !isEditingHtmlRef.current) {
      const serialized = blocksToHtml(template.blocks, { annotate: true });
      setHtmlDraft(serialized);
      setSyncWarning(null);
    }
  }, [template, template?._id, template?.blocks]);

  if (!template) {
    return (
      <div className="panel-body-empty">
        <p>Select a template to edit its HTML and CSS.</p>
      </div>
    );
  }

  const handleHtmlChange = (nextHtml: string) => {
    isEditingHtmlRef.current = true;
    setHtmlDraft(nextHtml);

    try {
      const { blocks, warnings } = htmlToBlocks(nextHtml, template.blocks);
      onReplaceBlocksFromHtml(blocks);
      setSyncWarning(warnings[0] ?? null);
    } catch (err) {
      setSyncWarning(
        err instanceof Error ? err.message : 'Unable to parse HTML changes yet.'
      );
    } finally {
      // Allow subsequent visual edits to re-serialize after this synchronous event completes.
      queueMicrotask(() => {
        isEditingHtmlRef.current = false;
      });
    }
  };

  const handleFormatHtml = () => {
    const formatted = blocksToHtml(template.blocks, { annotate: true });
    setHtmlDraft(formatted);
    setSyncWarning(null);
  };

  const handleFormatCss = () => {
    const formatted = template.styles
      .replace(/\}\s*/g, '}\n')
      .replace(/\{\s*/g, ' {\n  ')
      .replace(/;\s*(?!\n|\})/g, ';\n  ')
      .replace(/\s+\}/g, '\n}')
      .trim();
    onUpdateStyles(formatted);
  };

  return (
    <div className="code-editor-container">
      <div className="code-subtabs">
        <button
          type="button"
          className={`code-subtab ${activeCodeTab === 'html' ? 'active' : ''}`}
          onClick={() => setActiveCodeTab('html')}
        >
          <Code2 size={14} />
          Template HTML
        </button>
        <button
          type="button"
          className={`code-subtab ${activeCodeTab === 'css' ? 'active' : ''}`}
          onClick={() => setActiveCodeTab('css')}
        >
          <Paintbrush size={14} />
          Template CSS (styles)
        </button>
      </div>

      {activeCodeTab === 'html' ? (
        <div className="code-pane">
          <div className="code-toolbar">
            <div className="sync-status">
              {syncWarning ? (
                <span className="sync-warn">
                  <AlertTriangle size={13} />
                  {syncWarning}
                </span>
              ) : (
                <span className="sync-ok">
                  <CheckCircle2 size={13} />
                  Synced ({template.blocks.length} blocks)
                </span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={handleFormatHtml}
            >
              Re-sync / Format
            </button>
          </div>

          <div className="codemirror-full-wrap">
            <CodeMirror
              value={htmlDraft}
              height="100%"
              extensions={[htmlLang()]}
              onChange={handleHtmlChange}
              basicSetup={{
                lineNumbers: true,
                foldGutter: true,
                highlightActiveLine: true,
              }}
            />
          </div>

          <p className="code-footnote">
            Edits to HTML tags (<code>&lt;h1&gt;</code>, <code>&lt;p&gt;</code>,{' '}
            <code>&lt;img&gt;</code>, <code>&lt;a class=&quot;button&quot;&gt;</code>,{' '}
            <code>.divider</code>, <code>table.columns</code>, or custom HTML) update the
            visual canvas and preview immediately.
          </p>
        </div>
      ) : (
        <div className="code-pane">
          <div className="code-toolbar">
            <div className="sync-status">
              <span className="sync-ok">
                <CheckCircle2 size={13} />
                Live CSS bound to template.styles
              </span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={handleFormatCss}
            >
              Format CSS
            </button>
          </div>

          <div className="codemirror-full-wrap">
            <CodeMirror
              value={template.styles}
              height="100%"
              extensions={[cssLang()]}
              onChange={(val) => onUpdateStyles(val)}
              basicSetup={{
                lineNumbers: true,
                foldGutter: true,
                highlightActiveLine: true,
              }}
            />
          </div>

          <p className="code-footnote">
            Dangerous directives (<code>@import</code>, <code>expression()</code>,{' '}
            <code>javascript:</code> URLs) are stripped automatically in preview.
          </p>
        </div>
      )}
    </div>
  );
}
