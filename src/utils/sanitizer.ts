import DOMPurify from 'dompurify';

const ALLOWED_HTML_TAGS = [
  'section',
  'article',
  'header',
  'footer',
  'main',
  'nav',
  'div',
  'span',
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'a',
  'img',
  'button',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'td',
  'th',
  'ul',
  'ol',
  'li',
  'br',
  'hr',
  'strong',
  'em',
  'b',
  'i',
  'u',
  'small',
  'center',
  'blockquote',
  'figure',
  'figcaption',
];

const ALLOWED_HTML_ATTRS = [
  'class',
  'id',
  'style',
  'href',
  'src',
  'alt',
  'title',
  'width',
  'height',
  'align',
  'valign',
  'colspan',
  'rowspan',
  'cellpadding',
  'cellspacing',
  'border',
  'target',
  'rel',
  'role',
  'aria-label',
  'data-block-type',
  'data-block-id',
  'data-block-group',
];

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=]+$/i;

/**
 * Validates and sanitizes a URL used in links or image sources.
 * Rejects javascript:, vbscript:, and non-image data: URIs.
 */
export function sanitizeUrl(
  rawUrl: string,
  options: { allowDataImage?: boolean; fallback?: string } = {}
): string {
  const { allowDataImage = false, fallback = '#' } = options;
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return fallback;
  }

  // Allow template placeholder tokens like {{ctaUrl}}
  if (/^\{\{[\w.]+\}\}$/.test(trimmed)) {
    return trimmed;
  }

  // Allow safe relative paths or anchor links
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) {
    return trimmed;
  }

  if (allowDataImage && SAFE_DATA_IMAGE_RE.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (SAFE_URL_PROTOCOLS.has(parsed.protocol.toLowerCase())) {
      return trimmed;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Sanitizes arbitrary HTML (such as rawHtml blocks or HTML code editor input)
 * using DOMPurify with an email-safe allowlist and URI protocol validation.
 */
export function sanitizeHtml(dirtyHtml: string): string {
  if (!dirtyHtml) {
    return '';
  }

  const cleaned = DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS: ALLOWED_HTML_TAGS,
    ALLOWED_ATTR: ALLOWED_HTML_ATTRS,
    ALLOW_DATA_ATTR: false,
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'applet', 'base', 'meta', 'link', 'svg', 'math', 'form'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus', 'onblur'],
    ALLOW_UNKNOWN_PROTOCOLS: false,
  });

  // Post-process href/src attributes via DOMParser to guarantee data:image safety on <img>
  // while blocking data: URIs on <a href>.
  if (typeof DOMParser === 'undefined') {
    return cleaned;
  }

  const doc = new DOMParser().parseFromString(cleaned, 'text/html');
  doc.querySelectorAll('a[href]').forEach((anchor) => {
    const href = anchor.getAttribute('href') ?? '';
    const safeHref = sanitizeUrl(href, { allowDataImage: false, fallback: '#' });
    anchor.setAttribute('href', safeHref);
  });

  doc.querySelectorAll('img[src]').forEach((img) => {
    const src = img.getAttribute('src') ?? '';
    const safeSrc = sanitizeUrl(src, { allowDataImage: true, fallback: '' });
    if (safeSrc) {
      img.setAttribute('src', safeSrc);
    } else {
      img.removeAttribute('src');
    }
  });

  return doc.body.innerHTML;
}

/**
 * Sanitizes template-level CSS to prevent CSS-based script/import vectors
 * such as @import, expression(), behavior:, and javascript: URLs.
 */
export function sanitizeCss(rawCss: string): string {
  if (!rawCss) {
    return '';
  }

  return rawCss
    .replace(/@import\b[^;]*(;|$)/gi, '')
    .replace(/expression\s*\([^)]*\)/gi, '')
    .replace(/behavior\s*:[^;]*(;|$)/gi, '')
    .replace(/-moz-binding\s*:[^;]*(;|$)/gi, '')
    .replace(/url\s*\(\s*(['"]?)\s*javascript:[^)]*\)/gi, 'url()')
    .replace(/<\/style/gi, '<\\/style');
}

/**
 * Escapes plain text for safe insertion into HTML element content or attributes.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
