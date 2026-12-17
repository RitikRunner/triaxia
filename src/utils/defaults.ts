import type {
  BlockType,
  EmailBlock,
  EmailTemplate,
  NewTemplateInput,
  PaletteItemDefinition,
} from '../types/template';

export const PALETTE_ITEMS: PaletteItemDefinition[] = [
  {
    type: 'header',
    label: 'Header',
    description: 'Large headline (H1)',
  },
  {
    type: 'paragraph',
    label: 'Paragraph',
    description: 'Body copy block',
  },
  {
    type: 'image',
    label: 'Image',
    description: 'Banner or photo via URL/upload',
  },
  {
    type: 'button',
    label: 'Button',
    description: 'Call-to-action (Label|URL)',
  },
  {
    type: 'divider',
    label: 'Divider',
    description: 'Horizontal section rule',
  },
  {
    type: 'column',
    label: 'Column',
    description: '2-column grid item',
  },
  {
    type: 'rawHtml',
    label: 'Raw HTML',
    description: 'Custom HTML snippet',
  },
];

export const DEFAULT_TEMPLATE_CSS = `body {
  font-family: 'Arial', sans-serif;
  margin: 0;
  padding: 0;
  background: #f4f6f9;
}
h1 {
  color: #1f2937;
  text-align: center;
  margin: 16px 0;
}
p {
  font-size: 16px;
  line-height: 1.6;
  color: #4b5563;
  text-align: center;
}
a.button {
  display: inline-block;
  padding: 12px 26px;
  border-radius: 6px;
  background: #007c89;
  color: #ffffff;
  font-weight: bold;
  text-decoration: none;
  margin: 12px 0;
}
img {
  display: block;
  margin: 16px auto;
  max-width: 100%;
  border-radius: 8px;
}
.columns {
  width: 100%;
  table-layout: fixed;
}
.column {
  width: 50%;
  padding: 12px;
  vertical-align: top;
}
.divider {
  border-top: 1px solid #d1d5db;
  margin: 20px 0;
}
.footer {
  font-size: 12px;
  color: #6b7280;
  text-align: center;
  margin-top: 20px;
}`;

export function generateBlockId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `blk_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `blk_${Math.random().toString(36).slice(2, 12)}`;
}

export function generateTemplateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `tpl_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `tpl_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

/** Creates an inline SVG data-URI hero image so new templates render crisply offline. */
export const DEFAULT_SAMPLE_IMAGE_URL =
  'https://placehold.co/600x240/007c89/ffffff?text=Campaign+Hero+Banner';

export function createDefaultBlock(
  type: BlockType,
  overrides: Partial<EmailBlock> = {}
): EmailBlock {
  const id = overrides.id ?? generateBlockId();

  switch (type) {
    case 'header':
      return {
        id,
        type,
        text: overrides.text ?? 'Hello {{firstName}}, Welcome!',
      };
    case 'paragraph':
      return {
        id,
        type,
        text:
          overrides.text ??
          'Share your latest update, product highlight, or story with your subscribers.',
      };
    case 'image':
      return {
        id,
        type,
        text: overrides.text ?? DEFAULT_SAMPLE_IMAGE_URL,
        alt: overrides.alt ?? 'Featured campaign visual',
      };
    case 'button':
      return {
        id,
        type,
        text: overrides.text ?? 'Get Started|https://www.example.com',
      };
    case 'divider':
      return {
        id,
        type,
        text: overrides.text ?? '',
      };
    case 'column':
      return {
        id,
        type,
        text: overrides.text ?? 'Column highlight: Add concise feature or article copy.',
      };
    case 'rawHtml':
      return {
        id,
        type,
        text:
          overrides.text ??
          "<div class='footer'>© 2026 Example Company. All rights reserved.</div>",
      };
  }
}

export function createNewTemplate(input: NewTemplateInput): EmailTemplate {
  const nowIso = new Date().toISOString();
  const templateId = generateTemplateId();

  let starterBlocks: EmailBlock[] = [];
  if (input.starterPreset === 'marketing') {
    starterBlocks = [
      createDefaultBlock('header', { text: 'Welcome, {{firstName}}!' }),
      createDefaultBlock('image'),
      createDefaultBlock('paragraph', {
        text: 'Discover what is new this month and take advantage of our latest release.',
      }),
      createDefaultBlock('button', { text: 'Explore Now|https://www.example.com/explore' }),
      createDefaultBlock('divider'),
      createDefaultBlock('rawHtml', {
        text: "<div class='footer'>© 2026 Example Company • Unsubscribe</div>",
      }),
    ];
  } else if (input.starterPreset === 'newsletter') {
    starterBlocks = [
      createDefaultBlock('header', { text: 'Monthly Newsletter' }),
      createDefaultBlock('paragraph', {
        text: 'Curated highlights, tips, and updates for {{firstName}}.',
      }),
      createDefaultBlock('column', { text: 'Spotlight 1: Key product improvements this month.' }),
      createDefaultBlock('column', { text: 'Spotlight 2: Upcoming webinars and community events.' }),
      createDefaultBlock('button', { text: 'Read More|https://www.example.com/newsletter' }),
      createDefaultBlock('divider'),
      createDefaultBlock('rawHtml', {
        text: "<div class='footer'>Follow us | © 2026 Example Company</div>",
      }),
    ];
  }

  return {
    _id: templateId,
    orgId: input.orgId.trim() || 'org_123456',
    name: input.name.trim() || 'Untitled Email Template',
    description:
      input.description.trim() ||
      'Custom email template created in Triaxia Email Studio.',
    status: input.status || 'DRAFT',
    version: { $numberLong: '1' },
    folderId: input.folderId.trim() || 'folder_001',
    blocks: starterBlocks,
    styles: DEFAULT_TEMPLATE_CSS,
    metadata: {
      category: input.category.trim() || 'Marketing',
      tags: input.tags.length > 0 ? input.tags : ['custom', 'email'],
      ownership: {
        type: 'org',
        orgId: input.orgId.trim() || 'org_123456',
        userId: input.createdBy.trim() || 'user_789',
      },
      createdBy: input.createdBy.trim() || 'user_789',
      createdAt: { $date: nowIso },
      updatedAt: { $date: nowIso },
    },
    createdBy: input.createdBy.trim() || 'user_789',
    createdAt: { $date: nowIso },
    updatedAt: { $date: nowIso },
    _class: 'com.triaxa.templateService.model.template.UserDefineTemplate',
  };
}
