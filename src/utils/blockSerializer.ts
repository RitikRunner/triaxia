import type { BlockType, EmailBlock, EmailTemplate } from '../types/template';
import { generateBlockId } from './defaults';
import { formatButtonText, parseButtonText } from './jsonSchema';
import { escapeHtml, sanitizeCss, sanitizeHtml, sanitizeUrl } from './sanitizer';
import { interpolateVariables } from './variables';

const VALID_BLOCK_TYPES = new Set<BlockType>([
  'header',
  'paragraph',
  'image',
  'button',
  'divider',
  'column',
  'rawHtml',
]);

function formatParagraphTextHtml(text: string): string {
  return escapeHtml(text).replace(/\r?\n/g, '<br />');
}

function renderSingleBlockHtml(
  block: EmailBlock,
  options: {
    annotate: boolean;
    interpolateVars: boolean;
    sampleVariables: Record<string, string>;
  }
): string {
  const { annotate, interpolateVars, sampleVariables } = options;
  const text = interpolateVariables(block.text, sampleVariables, interpolateVars);
  const attrType = annotate ? ` data-block-type="${block.type}"` : '';
  const attrId = annotate ? ` data-block-id="${escapeHtml(block.id)}"` : '';
  const attrs = `${attrType}${attrId}`;

  switch (block.type) {
    case 'header':
      return `<h1${attrs}>${escapeHtml(text)}</h1>`;
    case 'paragraph':
      return `<p${attrs}>${formatParagraphTextHtml(text)}</p>`;
    case 'image': {
      const safeSrc = sanitizeUrl(text, { allowDataImage: true, fallback: '' });
      const altText = block.alt ? escapeHtml(block.alt) : 'Email visual';
      return `<img${attrs} src="${escapeHtml(safeSrc)}" alt="${altText}" />`;
    }
    case 'button': {
      const { label, url } = parseButtonText(text);
      const safeUrl = sanitizeUrl(url, { allowDataImage: false, fallback: '#' });
      return `<div${attrs} style="text-align: center;"><a class="button" href="${escapeHtml(safeUrl)}">${escapeHtml(label)}</a></div>`;
    }
    case 'divider':
      return `<div class="divider"${attrs}></div>`;
    case 'column':
      return `<td class="column"${attrs}>${formatParagraphTextHtml(text)}</td>`;
    case 'rawHtml': {
      const sanitized = sanitizeHtml(text);
      if (!annotate) {
        return sanitized;
      }
      return `<div${attrs}>${sanitized}</div>`;
    }
  }
}

/**
 * Serializes an ordered EmailBlock[] into an HTML body string.
 * Consecutive `column` blocks are grouped into a responsive `<table class="columns">` layout.
 */
export function blocksToHtml(
  blocks: EmailBlock[],
  options: {
    annotate?: boolean;
    interpolateVars?: boolean;
    sampleVariables?: Record<string, string>;
  } = {}
): string {
  const {
    annotate = false,
    interpolateVars = false,
    sampleVariables = {},
  } = options;

  const chunks: string[] = [];
  let idx = 0;

  while (idx < blocks.length) {
    const current = blocks[idx];

    if (current.type === 'column') {
      const columnGroup: EmailBlock[] = [];
      while (idx < blocks.length && blocks[idx].type === 'column') {
        columnGroup.push(blocks[idx]);
        idx += 1;
      }

      const cells = columnGroup
        .map((colBlock) =>
          renderSingleBlockHtml(colBlock, {
            annotate,
            interpolateVars,
            sampleVariables,
          })
        )
        .join('\n      ');

      chunks.push(
        `<table class="columns" role="presentation" cellspacing="0" cellpadding="0" border="0"${annotate ? ' data-block-group="columns"' : ''}>\n  <tbody>\n    <tr>\n      ${cells}\n    </tr>\n  </tbody>\n</table>`
      );
      continue;
    }

    chunks.push(
      renderSingleBlockHtml(current, {
        annotate,
        interpolateVars,
        sampleVariables,
      })
    );
    idx += 1;
  }

  return chunks.join('\n');
}

function getCleanTextWithNewlines(el: Element): string {
  const clone = el.cloneNode(true) as Element;
  clone.querySelectorAll('br').forEach((br) => {
    br.replaceWith('\n');
  });
  return (clone.textContent ?? '').replace(/\u00a0/g, ' ').trim();
}

function extractImageBlock(img: Element, id: string): EmailBlock {
  const src = img.getAttribute('src') ?? '';
  const alt = img.getAttribute('alt') ?? undefined;
  return {
    id,
    type: 'image',
    text: src,
    ...(alt !== undefined ? { alt } : {}),
  };
}

function findDirectButtonAnchor(el: Element): HTMLAnchorElement | null {
  if (el.tagName === 'A' && el.classList.contains('button')) {
    return el as HTMLAnchorElement;
  }
  if (
    (el.tagName === 'DIV' || el.tagName === 'P' || el.tagName === 'CENTER') &&
    el.children.length === 1 &&
    el.firstElementChild?.tagName === 'A' &&
    el.firstElementChild.classList.contains('button')
  ) {
    return el.firstElementChild as HTMLAnchorElement;
  }
  return null;
}

/**
 * Parses an HTML string back into EmailBlock[] for bidirectional HTML <-> Visual sync.
 * Preserves existing block IDs when annotated with data-block-id or matched cleanly.
 */
export function htmlToBlocks(
  rawHtml: string,
  previousBlocks: EmailBlock[] = []
): { blocks: EmailBlock[]; warnings: string[] } {
  const warnings: string[] = [];
  const sanitized = sanitizeHtml(rawHtml);

  if (!sanitized.trim()) {
    return { blocks: [], warnings };
  }

  const doc = new DOMParser().parseFromString(sanitized, 'text/html');
  const blocks: EmailBlock[] = [];
  const usedIds = new Set<string>();

  const claimId = (candidateId: string | null, fallbackIndex: number): string => {
    if (candidateId && !usedIds.has(candidateId)) {
      usedIds.add(candidateId);
      return candidateId;
    }
    const prev = previousBlocks[fallbackIndex];
    if (prev && !usedIds.has(prev.id)) {
      usedIds.add(prev.id);
      return prev.id;
    }
    const fresh = generateBlockId();
    usedIds.add(fresh);
    return fresh;
  };

  const nodes = Array.from(doc.body.childNodes);

  for (const node of nodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? '').trim();
      if (text) {
        blocks.push({
          id: claimId(null, blocks.length),
          type: 'paragraph',
          text,
        });
      }
      continue;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      continue;
    }

    const el = node as Element;
    const declaredType = el.getAttribute('data-block-type');
    const declaredId = el.getAttribute('data-block-id');

    // Handle grouped column tables
    if (
      el.tagName === 'TABLE' &&
      (el.classList.contains('columns') ||
        el.getAttribute('data-block-group') === 'columns')
    ) {
      const cells = Array.from(el.querySelectorAll('td.column, td[data-block-type="column"]'));
      if (cells.length > 0) {
        for (const cell of cells) {
          const cellId = cell.getAttribute('data-block-id');
          blocks.push({
            id: claimId(cellId, blocks.length),
            type: 'column',
            text: getCleanTextWithNewlines(cell),
          });
        }
        continue;
      }
    }

    // Handle explicitly annotated blocks
    if (declaredType && VALID_BLOCK_TYPES.has(declaredType as BlockType)) {
      const type = declaredType as BlockType;
      const id = claimId(declaredId, blocks.length);

      if (type === 'rawHtml') {
        blocks.push({ id, type: 'rawHtml', text: el.innerHTML.trim() });
        continue;
      }
      if (type === 'divider') {
        blocks.push({ id, type: 'divider', text: '' });
        continue;
      }
      if (type === 'image') {
        const img = el.tagName === 'IMG' ? el : el.querySelector('img');
        if (img) {
          blocks.push(extractImageBlock(img, id));
          continue;
        }
      }
      if (type === 'button') {
        const anchor = findDirectButtonAnchor(el);
        if (anchor) {
          blocks.push({
            id,
            type: 'button',
            text: formatButtonText(
              anchor.textContent?.trim() ?? 'Click Here',
              anchor.getAttribute('href') ?? '#'
            ),
          });
          continue;
        }
      }
      if (type === 'header' || type === 'paragraph' || type === 'column') {
        blocks.push({
          id,
          type,
          text: getCleanTextWithNewlines(el),
        });
        continue;
      }
    }

    // Structural fallback heuristics for hand-edited HTML without data-block-* attributes
    const tag = el.tagName.toUpperCase();

    if (/^H[1-6]$/.test(tag)) {
      blocks.push({
        id: claimId(declaredId, blocks.length),
        type: 'header',
        text: getCleanTextWithNewlines(el),
      });
      continue;
    }

    if (tag === 'IMG') {
      blocks.push(extractImageBlock(el, claimId(declaredId, blocks.length)));
      continue;
    }

    const buttonAnchor = findDirectButtonAnchor(el);
    if (buttonAnchor) {
      blocks.push({
        id: claimId(declaredId, blocks.length),
        type: 'button',
        text: formatButtonText(
          buttonAnchor.textContent?.trim() ?? 'Click Here',
          buttonAnchor.getAttribute('href') ?? '#'
        ),
      });
      continue;
    }

    if (tag === 'HR' || (tag === 'DIV' && el.classList.contains('divider') && !el.textContent?.trim())) {
      blocks.push({
        id: claimId(declaredId, blocks.length),
        type: 'divider',
        text: '',
      });
      continue;
    }

    if (tag === 'P') {
      if (el.children.length === 1 && el.firstElementChild?.tagName === 'IMG') {
        blocks.push(extractImageBlock(el.firstElementChild, claimId(declaredId, blocks.length)));
      } else if (el.children.length === 0 || el.querySelectorAll('br, strong, em, b, i, u').length === el.children.length) {
        blocks.push({
          id: claimId(declaredId, blocks.length),
          type: 'paragraph',
          text: getCleanTextWithNewlines(el),
        });
      } else {
        blocks.push({
          id: claimId(declaredId, blocks.length),
          type: 'rawHtml',
          text: el.outerHTML,
        });
      }
      continue;
    }

    // Any other complex element (<div class="footer">, <section>, custom markup) -> rawHtml
    blocks.push({
      id: claimId(declaredId, blocks.length),
      type: 'rawHtml',
      text: el.outerHTML,
    });
  }

  return { blocks, warnings };
}

/**
 * Generates a complete HTML document for sandboxed iframe live preview or email export.
 */
export function buildEmailPreviewDocument(
  template: EmailTemplate,
  options: {
    interpolateVars?: boolean;
    sampleVariables?: Record<string, string>;
    responsive?: boolean;
  } = {}
): string {
  const {
    interpolateVars = false,
    sampleVariables = {},
    responsive = true,
  } = options;

  const safeCss = sanitizeCss(template.styles);
  const bodyHtml = blocksToHtml(template.blocks, {
    annotate: false,
    interpolateVars,
    sampleVariables,
  });

  // Base fallback styles ensure broken localhost asset URLs or icon classes still render cleanly
  // without interfering with the template's own CSS rules.
  const baseResetCss = `
    *, *::before, *::after { box-sizing: border-box; }
    img { max-width: 100%; height: auto; }
    .email-shell {
      max-width: 640px;
      margin: 0 auto;
      padding: 20px 16px;
    }
    .fas.fa-check::before { content: "✓ "; color: #22c55e; font-style: normal; }
    .fas.fa-star::before { content: "★"; color: #fbb324; font-style: normal; }
    @media (max-width: 480px) {
      .email-shell { padding: 12px 10px; }
      table.columns, table.columns tbody, table.columns tr, table.columns td.column {
        display: block !important;
        width: 100% !important;
      }
    }
  `;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  ${responsive ? '<meta name="viewport" content="width=device-width, initial-scale=1.0" />' : ''}
  <title>${escapeHtml(template.name)}</title>
  <style>${baseResetCss}</style>
  <style>${safeCss}</style>
</head>
<body>
  <div class="email-shell">
    ${bodyHtml}
  </div>
</body>
</html>`;
}
