export type BlockType =
  | 'header'
  | 'paragraph'
  | 'image'
  | 'button'
  | 'divider'
  | 'column'
  | 'rawHtml';

export interface MongoDateValue {
  $date: string;
}

export interface MongoLongValue {
  $numberLong: string;
}

export interface RawEmailBlock {
  text: string;
  type: BlockType | string;
}

export interface EmailBlock {
  /** Runtime identifier used for React reconciliation, selection, and drag-and-drop sorting. */
  id: string;
  type: BlockType;
  text: string;
  /** Optional alt text used in HTML/preview mode for image blocks. */
  alt?: string;
}

export interface TemplateOwnership {
  type: string;
  orgId: string;
  userId: string;
}

export interface TemplateMetadata {
  category: string;
  tags: string[];
  ownership: TemplateOwnership;
  createdBy: string;
  createdAt: MongoDateValue;
  updatedAt: MongoDateValue;
  [key: string]: unknown;
}

export type TemplateStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | (string & {});

export interface RawEmailTemplate {
  _id: string;
  orgId: string;
  name: string;
  description: string;
  status: TemplateStatus;
  version: MongoLongValue;
  folderId: string;
  assetId?: string;
  blocks: RawEmailBlock[];
  styles: string;
  metadata: TemplateMetadata;
  createdBy: string;
  createdAt: MongoDateValue;
  updatedAt: MongoDateValue;
  _class: string;
  [key: string]: unknown;
}

export interface EmailTemplate {
  _id: string;
  orgId: string;
  name: string;
  description: string;
  status: TemplateStatus;
  version: MongoLongValue;
  folderId: string;
  assetId?: string;
  blocks: EmailBlock[];
  styles: string;
  metadata: TemplateMetadata;
  createdBy: string;
  createdAt: MongoDateValue;
  updatedAt: MongoDateValue;
  _class: string;
  /** Preserves any extra non-standard top-level properties from imported JSON. */
  extraFields?: Record<string, unknown>;
}

export interface PaletteItemDefinition {
  type: BlockType;
  label: string;
  description: string;
}

export type PreviewViewport = 'desktop' | 'mobile';

export type RightPanelTab = 'inspector' | 'code' | 'metadata';

export type CodeEditorTab = 'html' | 'css';

export interface ToastNotification {
  id: string;
  kind: 'success' | 'warning' | 'error' | 'info';
  title: string;
  detail?: string;
}

export interface NewTemplateInput {
  name: string;
  description: string;
  category: string;
  tags: string[];
  status: TemplateStatus;
  orgId: string;
  folderId: string;
  createdBy: string;
  starterPreset: 'blank' | 'marketing' | 'newsletter';
}
