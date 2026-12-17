import type {
  BlockType,
  EmailBlock,
  EmailTemplate,
  MongoDateValue,
  MongoLongValue,
  RawEmailBlock,
  TemplateMetadata,
} from '../types/template';
import {
  DEFAULT_TEMPLATE_CSS,
  generateBlockId,
  generateTemplateId,
} from './defaults';

const VALID_BLOCK_TYPES = new Set<BlockType>([
  'header',
  'paragraph',
  'image',
  'button',
  'divider',
  'column',
  'rawHtml',
]);

const KNOWN_TEMPLATE_KEYS = new Set([
  '_id',
  'orgId',
  'name',
  'description',
  'status',
  'version',
  'folderId',
  'assetId',
  'blocks',
  'styles',
  'metadata',
  'createdBy',
  'createdAt',
  'updatedAt',
  '_class',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim().length > 0 ? value : fallback;
}

function asString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function normalizeMongoDate(value: unknown, fallbackIso: string): MongoDateValue {
  if (isRecord(value) && typeof value.$date === 'string' && value.$date.trim()) {
    return { $date: value.$date };
  }
  if (typeof value === 'string' && value.trim()) {
    return { $date: value };
  }
  return { $date: fallbackIso };
}

function normalizeMongoLong(value: unknown): MongoLongValue {
  if (isRecord(value) && typeof value.$numberLong === 'string') {
    return { $numberLong: value.$numberLong };
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { $numberLong: String(Math.max(1, Math.trunc(value))) };
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    return { $numberLong: value.trim() };
  }
  return { $numberLong: '1' };
}

/**
 * Splits a button block's "Label|URL" string into label and destination URL.
 */
export function parseButtonText(text: string): { label: string; url: string } {
  if (!text) {
    return { label: 'Click Here', url: 'https://www.example.com' };
  }

  const separatorIndex = text.indexOf('|');
  if (separatorIndex === -1) {
    return { label: text.trim() || 'Click Here', url: '#' };
  }

  const label = text.slice(0, separatorIndex).trim() || 'Click Here';
  const url = text.slice(separatorIndex + 1).trim() || '#';
  return { label, url };
}

/**
 * Combines button label and URL back into the schema's "Label|URL" representation.
 */
export function formatButtonText(label: string, url: string): string {
  const cleanLabel = label.replace(/\|/g, '').trim() || 'Click Here';
  const cleanUrl = url.trim() || '#';
  return `${cleanLabel}|${cleanUrl}`;
}

function normalizeBlock(
  rawBlock: unknown,
  blockIndex: number,
  templateLabel: string,
  warnings: string[]
): EmailBlock | null {
  if (!isRecord(rawBlock)) {
    warnings.push(
      `${templateLabel}: skipped malformed non-object block at index ${blockIndex}.`
    );
    return null;
  }

  const rawType = asString(rawBlock.type, '').trim();
  const rawText = typeof rawBlock.text === 'string' ? rawBlock.text : '';

  if (VALID_BLOCK_TYPES.has(rawType as BlockType)) {
    const type = rawType as BlockType;
    const alt = typeof rawBlock.alt === 'string' ? rawBlock.alt : undefined;
    return {
      id: generateBlockId(),
      type,
      text: rawText,
      ...(alt !== undefined ? { alt } : {}),
    };
  }

  warnings.push(
    `${templateLabel}: unknown block type "${rawType || 'missing'}" at index ${blockIndex} was converted to rawHtml.`
  );
  return {
    id: generateBlockId(),
    type: 'rawHtml',
    text: rawText,
  };
}

function normalizeMetadata(
  rawMeta: unknown,
  orgId: string,
  createdBy: string,
  nowIso: string
): TemplateMetadata {
  if (!isRecord(rawMeta)) {
    return {
      category: 'Marketing',
      tags: [],
      ownership: { type: 'org', orgId, userId: createdBy },
      createdBy,
      createdAt: { $date: nowIso },
      updatedAt: { $date: nowIso },
    };
  }

  const rawOwnership = isRecord(rawMeta.ownership) ? rawMeta.ownership : {};
  const tags = Array.isArray(rawMeta.tags)
    ? rawMeta.tags.filter((tag): tag is string => typeof tag === 'string')
    : [];

  const extraMeta: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(rawMeta)) {
    if (
      key !== 'category' &&
      key !== 'tags' &&
      key !== 'ownership' &&
      key !== 'createdBy' &&
      key !== 'createdAt' &&
      key !== 'updatedAt'
    ) {
      extraMeta[key] = val;
    }
  }

  return {
    ...extraMeta,
    category: asNonEmptyString(rawMeta.category, 'Marketing'),
    tags,
    ownership: {
      type: asNonEmptyString(rawOwnership.type, 'org'),
      orgId: asNonEmptyString(rawOwnership.orgId, orgId),
      userId: asNonEmptyString(rawOwnership.userId, createdBy),
    },
    createdBy: asNonEmptyString(rawMeta.createdBy, createdBy),
    createdAt: normalizeMongoDate(rawMeta.createdAt, nowIso),
    updatedAt: normalizeMongoDate(rawMeta.updatedAt, nowIso),
  };
}

export interface ParsedTemplatesResult {
  templates: EmailTemplate[];
  warnings: string[];
}

/**
 * Parses and validates raw JSON text or parsed objects into normalized EmailTemplate[].
 * Recovers gracefully from incomplete/partial fields while reporting warnings.
 */
export function parseTemplatesJson(input: string | unknown): ParsedTemplatesResult {
  let parsed: unknown = input;

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      throw new Error('JSON input is empty. Provide an array of templates or a template object.');
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
      throw new Error(`Malformed JSON: ${msg}`);
    }
  }

  const rawItems: unknown[] = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed)
      ? [parsed]
      : [];

  if (rawItems.length === 0) {
    throw new Error(
      'Expected a JSON array of templates or a single template object, but found none.'
    );
  }

  const warnings: string[] = [];
  const templates: EmailTemplate[] = [];
  const seenIds = new Set<string>();
  const nowIso = new Date().toISOString();

  rawItems.forEach((item, index) => {
    if (!isRecord(item)) {
      warnings.push(`Skipped non-object template entry at index ${index}.`);
      return;
    }

    let id = asNonEmptyString(item._id, '');
    if (!id) {
      id = generateTemplateId();
      warnings.push(`Template at index ${index} was missing _id; generated ${id}.`);
    } else if (seenIds.has(id)) {
      const dedupedId = `${id}_${index}`;
      warnings.push(`Duplicate _id "${id}" detected; reassigned to "${dedupedId}".`);
      id = dedupedId;
    }
    seenIds.add(id);

    const name = asNonEmptyString(item.name, `Imported Template ${index + 1}`);
    if (typeof item.name !== 'string' || !item.name.trim()) {
      warnings.push(`Template "${id}" was missing a name; defaulted to "${name}".`);
    }

    const orgId = asNonEmptyString(item.orgId, 'org_123456');
    const createdBy = asNonEmptyString(item.createdBy, 'user_789');

    let blocks: EmailBlock[] = [];
    if (Array.isArray(item.blocks)) {
      blocks = item.blocks
        .map((blk, blkIdx) => normalizeBlock(blk, blkIdx, name, warnings))
        .filter((blk): blk is EmailBlock => blk !== null);
    } else if (item.blocks !== undefined) {
      warnings.push(`Template "${name}" had a non-array blocks field; initialized empty blocks.`);
    } else {
      warnings.push(`Template "${name}" was missing blocks; initialized empty blocks.`);
    }

    let styles: string;
    if (typeof item.styles === 'string') {
      styles = item.styles;
    } else {
      styles = DEFAULT_TEMPLATE_CSS;
      warnings.push(`Template "${name}" was missing styles; initialized default CSS.`);
    }

    const extraFields: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(item)) {
      if (!KNOWN_TEMPLATE_KEYS.has(key)) {
        extraFields[key] = val;
      }
    }

    templates.push({
      _id: id,
      orgId,
      name,
      description: asString(item.description, ''),
      status: asNonEmptyString(item.status, 'DRAFT'),
      version: normalizeMongoLong(item.version),
      folderId: asNonEmptyString(item.folderId, 'folder_001'),
      ...(typeof item.assetId === 'string' && item.assetId ? { assetId: item.assetId } : {}),
      blocks,
      styles,
      metadata: normalizeMetadata(item.metadata, orgId, createdBy, nowIso),
      createdBy,
      createdAt: normalizeMongoDate(item.createdAt, nowIso),
      updatedAt: normalizeMongoDate(item.updatedAt, nowIso),
      _class: asNonEmptyString(
        item._class,
        'com.triaxa.templateService.model.template.Template'
      ),
      ...(Object.keys(extraFields).length > 0 ? { extraFields } : {}),
    });
  });

  if (templates.length === 0) {
    throw new Error('No valid template objects were found in the supplied JSON.');
  }

  return { templates, warnings };
}

/**
 * Serializes an EmailTemplate back to the supplied user_templates.json schema.
 * Strips runtime-only fields (like block.id) and refreshes updatedAt timestamps.
 */
export function serializeTemplateForExport(
  template: EmailTemplate,
  options: { touchUpdatedAt?: boolean } = {}
): Record<string, unknown> {
  const { touchUpdatedAt = true } = options;
  const nowIso = new Date().toISOString();

  const exportedBlocks: RawEmailBlock[] = template.blocks.map((block) => ({
    text: block.text,
    type: block.type,
  }));

  const updatedMetadata: TemplateMetadata = {
    ...template.metadata,
    updatedAt: touchUpdatedAt ? { $date: nowIso } : template.metadata.updatedAt,
  };

  return {
    ...(template.extraFields ?? {}),
    _id: template._id,
    orgId: template.orgId,
    name: template.name,
    description: template.description,
    status: template.status,
    version: template.version,
    folderId: template.folderId,
    ...(template.assetId ? { assetId: template.assetId } : {}),
    blocks: exportedBlocks,
    styles: template.styles,
    metadata: updatedMetadata,
    createdBy: template.createdBy,
    createdAt: template.createdAt,
    updatedAt: touchUpdatedAt ? { $date: nowIso } : template.updatedAt,
    _class: template._class,
  };
}

export function exportTemplateToJsonString(
  template: EmailTemplate,
  options: { touchUpdatedAt?: boolean; pretty?: boolean } = {}
): string {
  const { pretty = true, touchUpdatedAt = true } = options;
  const payload = serializeTemplateForExport(template, { touchUpdatedAt });
  return JSON.stringify(payload, null, pretty ? 2 : 0);
}

export function exportAllTemplatesToJsonString(
  templates: EmailTemplate[],
  options: { touchUpdatedAt?: boolean; pretty?: boolean } = {}
): string {
  const { pretty = true, touchUpdatedAt = false } = options;
  const payload = templates.map((tpl) =>
    serializeTemplateForExport(tpl, { touchUpdatedAt })
  );
  return JSON.stringify(payload, null, pretty ? 2 : 0);
}
