import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  exportTemplateToJsonString,
  formatButtonText,
  parseButtonText,
  parseTemplatesJson,
} from '../src/utils/jsonSchema';

describe('jsonSchema', () => {
  it('loads all 10 sample templates from public/user_templates.json cleanly', () => {
    const raw = readFileSync(
      resolve(process.cwd(), 'public/user_templates.json'),
      'utf-8'
    );
    const { templates, warnings } = parseTemplatesJson(raw);

    expect(warnings).toHaveLength(0);
    expect(templates).toHaveLength(10);
    expect(templates[0].name).toBe('Monthly Newsletter');
    expect(templates[0].blocks.some((b) => b.type === 'column')).toBe(true);
    expect(templates[2].blocks.some((b) => b.type === 'rawHtml')).toBe(true);
  });

  it('recovers gracefully from incomplete template JSON and reports warnings', () => {
    const incomplete = JSON.stringify([
      {
        name: 'Partial Template',
        blocks: [
          { type: 'header', text: 'Hi' },
          { type: 'unknownWidget', text: '<b>Fallback</b>' },
          'bad-entry',
        ],
      },
    ]);

    const { templates, warnings } = parseTemplatesJson(incomplete);

    expect(templates).toHaveLength(1);
    expect(templates[0]._id).toMatch(/^tpl_/);
    expect(templates[0].blocks).toHaveLength(2);
    expect(templates[0].blocks[1].type).toBe('rawHtml');
    expect(warnings.length).toBeGreaterThanOrEqual(3);
  });

  it('throws clear errors on malformed JSON syntax or empty input', () => {
    expect(() => parseTemplatesJson('')).toThrow(/empty/i);
    expect(() => parseTemplatesJson('{ bad json')).toThrow(/Malformed JSON/i);
  });

  it('parses and formats Label|URL button text accurately', () => {
    expect(parseButtonText('Shop Now|https://example.com/shop?a=1|2')).toEqual({
      label: 'Shop Now',
      url: 'https://example.com/shop?a=1|2',
    });
    expect(parseButtonText('Read More')).toEqual({
      label: 'Read More',
      url: '#',
    });
    expect(formatButtonText('Buy | Now', 'https://example.com')).toBe(
      'Buy  Now|https://example.com'
    );
  });

  it('exports template JSON matching schema without runtime block ids', () => {
    const raw = readFileSync(
      resolve(process.cwd(), 'public/user_templates.json'),
      'utf-8'
    );
    const { templates } = parseTemplatesJson(raw);
    const exportedStr = exportTemplateToJsonString(templates[0], {
      touchUpdatedAt: false,
    });
    const exported = JSON.parse(exportedStr) as Record<string, unknown>;

    expect(exported._id).toBe(templates[0]._id);
    expect(exported.version).toEqual({ $numberLong: '1' });
    expect(Array.isArray(exported.blocks)).toBe(true);
    const firstBlock = (exported.blocks as Array<Record<string, unknown>>)[0];
    expect(firstBlock).toEqual({
      text: 'Your Monthly Updates',
      type: 'header',
    });
    expect(firstBlock.id).toBeUndefined();
  });
});
