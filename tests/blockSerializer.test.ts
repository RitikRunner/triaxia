import { describe, expect, it } from 'vitest';
import {
  blocksToHtml,
  buildEmailPreviewDocument,
  htmlToBlocks,
} from '../src/utils/blockSerializer';
import { createDefaultBlock, createNewTemplate } from '../src/utils/defaults';

describe('blockSerializer', () => {
  it('round-trips all 7 block types between blocks and annotated HTML', () => {
    const blocks = [
      createDefaultBlock('header', { text: 'Big Launch' }),
      createDefaultBlock('paragraph', { text: 'Line one\nLine two' }),
      createDefaultBlock('image', {
        text: 'https://example.com/banner.png',
        alt: 'Banner',
      }),
      createDefaultBlock('column', { text: 'Left col' }),
      createDefaultBlock('column', { text: 'Right col' }),
      createDefaultBlock('button', { text: 'Act Now|https://example.com/go' }),
      createDefaultBlock('divider'),
      createDefaultBlock('rawHtml', { text: '<div class="footer">Footer</div>' }),
    ];

    const html = blocksToHtml(blocks, { annotate: true });
    expect(html).toContain('<table class="columns"');

    const { blocks: parsed } = htmlToBlocks(html, blocks);
    expect(parsed).toHaveLength(blocks.length);
    expect(parsed.map((b) => b.type)).toEqual(blocks.map((b) => b.type));
    expect(parsed[0].text).toBe('Big Launch');
    expect(parsed[1].text).toBe('Line one\nLine two');
    expect(parsed[2].text).toBe('https://example.com/banner.png');
    expect(parsed[2].alt).toBe('Banner');
    expect(parsed[3].text).toBe('Left col');
    expect(parsed[4].text).toBe('Right col');
    expect(parsed[5].text).toBe('Act Now|https://example.com/go');
    expect(parsed[6].text).toBe('');
    expect(parsed[7].text).toBe('<div class="footer">Footer</div>');
  });

  it('parses unannotated hand-edited HTML using structural heuristics', () => {
    const html = `
      <h1>Hello World</h1>
      <p>Welcome aboard</p>
      <a class="button" href="https://example.com">Join</a>
      <div class="divider"></div>
      <section class="custom"><strong>Promo</strong></section>
    `;

    const { blocks } = htmlToBlocks(html);
    expect(blocks.map((b) => b.type)).toEqual([
      'header',
      'paragraph',
      'button',
      'divider',
      'rawHtml',
    ]);
    expect(blocks[2].text).toBe('Join|https://example.com');
  });

  it('interpolates {{variable}} placeholders in preview when enabled', () => {
    const tpl = createNewTemplate({
      name: 'Greeting',
      description: 'Test',
      category: 'Marketing',
      tags: ['test'],
      status: 'DRAFT',
      orgId: 'org_1',
      folderId: 'folder_1',
      createdBy: 'user_1',
      starterPreset: 'marketing',
    });

    const docWithVars = buildEmailPreviewDocument(tpl, {
      interpolateVars: true,
      sampleVariables: { firstName: 'Priya' },
    });
    expect(docWithVars).toContain('Welcome, Priya!');

    const docRaw = buildEmailPreviewDocument(tpl, { interpolateVars: false });
    expect(docRaw).toContain('Welcome, {{firstName}}!');
  });
});
