# Triaxia Email Studio — Drag-and-Drop Email Template Editor

A Mailchimp-inspired, web-based **Drag-and-Drop Email Template Editor** built exclusively with **React + TypeScript** (`strict: true`, zero `.js`/`.jsx` source files).

Users can load templates from the supplied `user_templates.json`, create new templates from scratch, build and reorder content blocks via drag-and-drop, edit block properties and raw HTML/CSS in real time, preview desktop/mobile layouts with `{{variable}}` interpolation inside a sandboxed iframe, and export schema-compliant JSON.

---

## Setup & Run Instructions

### Prerequisites
- **Node.js** v18+ (tested on Node v20.20.2)
- **npm** 9+ (tested on npm 10.8.2)

### Installation & Development
```bash
npm install
npm run dev
```
Open the local URL printed by Vite (default: `http://localhost:5173`).

On startup, the application automatically fetches `public/user_templates.json` (the supplied 10 sample templates) and persists local edits in `localStorage`. You can also click **Import JSON**, **Paste JSON**, or **Reset Samples** in the top toolbar.

### Available Scripts
| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run typecheck` | Run strict TypeScript check (`tsc -b --pretty false`) |
| `npm test` | Run Vitest unit & UI integration tests |
| `npm run build` | Type-check and build production bundle to `dist/` |

---

## Architecture & Key Decisions

### Project Structure
```text
src/
├── types/
│   └── template.ts            # Strict TS interfaces for templates, blocks, metadata, UI state
├── state/
│   └── editorReducer.ts       # Central reducer with bounded Undo/Redo history & edit coalescing
├── utils/
│   ├── defaults.ts            # Palette definitions, default CSS, & new-template/block factories
│   ├── jsonSchema.ts          # Runtime parser, malformed-JSON recovery, & schema-faithful exporter
│   ├── blockSerializer.ts     # Bidirectional Blocks <-> HTML serializer/parser & preview builder
│   ├── sanitizer.ts           # DOMPurify HTML sanitizer, URL validator, & CSS directive filter
│   └── variables.ts           # {{variable}} extraction & preview interpolation
├── components/
│   ├── HeaderBar.tsx          # Searchable/filterable template picker, Import/Export, Undo/Redo
│   ├── ComponentPalette.tsx   # Draggable content block palette + quick-add buttons
│   ├── EmailCanvas.tsx        # Sortable drag-and-drop canvas with drop insertion indicators
│   ├── BlockCard.tsx          # Visual block card with move/duplicate/delete & image fallback
│   ├── PropertiesPanel.tsx    # Context-sensitive Block Inspector & Template Metadata editor
│   ├── CodeEditorPanel.tsx    # CodeMirror HTML & CSS editors with live sync status
│   ├── LivePreviewPane.tsx    # Sandboxed <iframe sandbox=""> preview (Desktop 640px / Mobile 375px)
│   ├── CreateTemplateModal.tsx# Create new template from scratch (blank or starter presets)
│   ├── JsonModals.tsx         # Paste/Validate JSON modal & Copy/Download JSON export modal
│   └── ToastBanner.tsx        # Dismissible notifications for warnings, errors, & actions
└── styles/
    └── global.css             # Studio layout & responsive styles
```

### Key Decisions
1. **Strict TypeScript Throughout**: All application, configuration (`vite.config.ts`, `vitest.config.ts`), and test files use `.ts`/`.tsx` with `strict: true` and `noImplicitAny: true`.
2. **Predictable Reducer + Coalesced Undo/Redo (`src/state/editorReducer.ts`)**: All mutations flow through a single typed reducer with a 50-step Undo/Redo history stack (`Cmd/Ctrl+Z`, `Cmd/Ctrl+Shift+Z`, and toolbar buttons). Consecutive text/CSS edits on the same target within 700ms coalesce so Undo reverts logical edits rather than single characters.
3. **Drag-and-Drop with `@dnd-kit`**: A shared `<DndContext>` connects the left `ComponentPalette` (`useDraggable`) and the center `EmailCanvas` (`SortableContext` + `useSortable` + `useDroppable`), supporting both palette-to-canvas insertion at an exact position and canvas block reordering, plus accessible keyboard sorting and click-to-add buttons.
4. **Resilient JSON Handling (`src/utils/jsonSchema.ts`)**: Accepts arrays or single template objects, validates every field at runtime, deduplicates duplicate `_id`s, converts unknown block types to `rawHtml` with non-blocking warnings, recovers missing metadata/styles defaults, and rejects malformed JSON syntax with clear error toasts.

---

## Mapping Visual Blocks to the JSON Schema

Each template in `user_templates.json` stores an ordered `blocks` array of `{ "type": ..., "text": ... }` objects plus a template-level `styles` CSS string and `metadata`.

| Block Type | Visual / HTML Representation | JSON `blocks` Entry |
| --- | --- | --- |
| `header` | `<h1>{text}</h1>` | `{ "type": "header", "text": "Your Monthly Updates" }` |
| `paragraph` | `<p>{text}</p>` (newlines mapped to `<br />`) | `{ "type": "paragraph", "text": "Check out our latest news..." }` |
| `image` | `<img src="{text}" alt="..." />` | `{ "type": "image", "text": "https://.../banner.png" }` |
| `button` | `<a class="button" href="{url}">{label}</a>` | `{ "type": "button", "text": "Read More\|https://example.com" }` |
| `divider` | `<div class="divider"></div>` | `{ "type": "divider", "text": "" }` |
| `column` | Consecutive `column` blocks group into `<table class="columns"><tr><td class="column">...</td></tr></table>` | `{ "type": "column", "text": "Article 1: ..." }` |
| `rawHtml` | Sanitized HTML rendered directly | `{ "type": "rawHtml", "text": "<div class='footer'>...</div>" }` |

- Runtime block `id`s (needed for React keys and drag-and-drop sorting) are generated in memory on load and stripped during JSON export so exported templates match the supplied schema cleanly.
- Button `Label|URL` strings split on the first `|` character (`parseButtonText` / `formatButtonText`), preserving query parameters safely.
- Broken/unreachable sample image URLs (such as `http://localhost:8089/...` from the supplied JSON when no backend asset server is running) display a graceful fallback card on the canvas, while allowing local image uploads (`data:image/*`) or URL edits in the inspector.

---

## Bidirectional Synchronization (Visual ↔ HTML/CSS ↔ Live Preview)

1. **Single Source of Truth**: Both the Visual Canvas and Code Editor read from and update the active `EmailTemplate` (`blocks` and `styles`) in `editorReducer`.
2. **Visual → HTML & Preview**: Any visual add, reorder, duplicate, delete, or inspector edit immediately re-serializes `template.blocks` via `blocksToHtml(blocks, { annotate: true })` and regenerates the preview `srcDoc` via `buildEmailPreviewDocument(template)`.
3. **HTML → Visual**: Editing in the **Template HTML** CodeMirror tab runs `htmlToBlocks(nextHtml, template.blocks)` via `DOMParser` after sanitization. Tagged elements (`data-block-type` / `data-block-id`) and standard semantic tags (`<h1>`–`<h6>`, `<p>`, `<img>`, `<a class="button">`, `<hr>`/`.divider`, `<table class="columns">`, or arbitrary HTML) map back into typed `EmailBlock[]` and immediately update the Visual Canvas and Live Preview.
4. **CSS Synchronization**: Edits in **Template CSS (`styles`)** update `template.styles` immediately and inject into the preview iframe's `<style>` tag.

---

## Creating a New Template from Scratch

Clicking **New Template** opens `CreateTemplateModal`, allowing the user to configure:
- **Template Identity**: `name`, `description`, `status` (`DRAFT` / `PUBLISHED` / `ARCHIVED`)
- **Metadata**: `category`, comma-separated `tags`, `orgId`, `folderId`, `createdBy`
- **Starting Layout**: **Blank Canvas** (0 blocks), **Marketing Promo**, or **2-Column Newsletter**

`createNewTemplate()` initializes a unique `tpl_<uuid>` ID, Mongo Extended JSON fields (`version: { $numberLong: "1" }`, `createdAt`/`updatedAt: { $date: "..." }`), ownership metadata, and starter responsive CSS matching the supplied schema's selectors (`body`, `h1`, `p`, `a.button`, `img`, `.columns`, `.column`, `.divider`, `.footer`).

---

## Security: Sanitization & Sandboxing for `rawHtml` and CSS

User-supplied `rawHtml`, HTML code edits, and CSS styles are treated as untrusted input using two defense-in-depth layers:
1. **DOMPurify + URL/CSS Filtering (`src/utils/sanitizer.ts`)**:
   - `sanitizeHtml()` strips `<script>`, `<iframe>`, `<object>`, `<embed>`, `<svg>`, `<form>`, inline `on*` event handlers (`onerror`, `onclick`, `onload`), and `javascript:` / `vbscript:` / `data:text/html` URIs.
   - `sanitizeUrl()` permits only `http:`, `https:`, `mailto:`, `tel:`, relative paths, `{{variable}}` tokens, and (on `<img>` only) `data:image/*` base64 uploads.
   - `sanitizeCss()` strips `@import`, `expression()`, `behavior:`, `-moz-binding`, and `javascript:` URLs inside CSS.
2. **Zero-Privilege Sandboxed Preview (`LivePreviewPane.tsx`)**:
   - The preview renders inside `<iframe sandbox="" srcDoc={...} />` (neither `allow-scripts` nor `allow-same-origin` is granted), preventing any script execution, cookie/`localStorage` access, or CSS leakage into the host editor.

---

## Limitations & Trade-offs

- **Image `alt` text on JSON export**: The supplied schema stores images solely as `{ "type": "image", "text": "<url>" }`. The editor supports editing `alt` text for HTML mode and live preview, while strict JSON export outputs `{ "type", "text" }` to avoid introducing unexpected properties into the backend schema.
- **Unreachable Local Asset URLs**: Sample templates referencing `http://localhost:8089/api/internal/content/templates/assets/...` cannot load images unless that backend asset service is running locally. The canvas handles this gracefully with an inline fallback notice and a **Use Sample Banner** / **Upload Image** option in the inspector.
- **HTML Round-Trip Granularity**: Arbitrary custom HTML added directly in the HTML editor outside recognized block tags is preserved faithfully as a `rawHtml` block.
- **Client-Side Persistence Only**: Templates persist in browser `localStorage` and export/import as JSON files; there is no remote backend API.
