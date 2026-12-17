import { describe, expect, it } from 'vitest';
import {
  createInitialEditorState,
  editorReducer,
  getActiveTemplate,
} from '../src/state/editorReducer';
import { createNewTemplate } from '../src/utils/defaults';

function buildSeedState() {
  const tpl = createNewTemplate({
    name: 'Test Campaign',
    description: 'Desc',
    category: 'Marketing',
    tags: ['promo'],
    status: 'DRAFT',
    orgId: 'org_1',
    folderId: 'folder_1',
    createdBy: 'user_1',
    starterPreset: 'marketing',
  });

  return editorReducer(createInitialEditorState(), {
    type: 'LOAD_TEMPLATES',
    templates: [tpl],
  });
}

describe('editorReducer', () => {
  it('supports adding, reordering, duplicating, and deleting blocks with undo/redo', () => {
    let state = buildSeedState();
    const initialCount = getActiveTemplate(state)!.blocks.length;

    // Add block at index 0
    state = editorReducer(state, { type: 'ADD_BLOCK', blockType: 'divider', index: 0 });
    expect(getActiveTemplate(state)!.blocks).toHaveLength(initialCount + 1);
    expect(getActiveTemplate(state)!.blocks[0].type).toBe('divider');

    // Reorder block from index 0 to index 2
    state = editorReducer(state, { type: 'REORDER_BLOCKS', fromIndex: 0, toIndex: 2 });
    expect(getActiveTemplate(state)!.blocks[2].type).toBe('divider');

    // Duplicate block
    const targetId = getActiveTemplate(state)!.blocks[2].id;
    state = editorReducer(state, { type: 'DUPLICATE_BLOCK', blockId: targetId });
    expect(getActiveTemplate(state)!.blocks).toHaveLength(initialCount + 2);

    // Delete duplicated block
    const dupId = state.selectedBlockId!;
    state = editorReducer(state, { type: 'DELETE_BLOCK', blockId: dupId });
    expect(getActiveTemplate(state)!.blocks).toHaveLength(initialCount + 1);

    // Undo delete -> back to +2
    state = editorReducer(state, { type: 'UNDO' });
    expect(getActiveTemplate(state)!.blocks).toHaveLength(initialCount + 2);

    // Redo delete -> back to +1
    state = editorReducer(state, { type: 'REDO' });
    expect(getActiveTemplate(state)!.blocks).toHaveLength(initialCount + 1);
  });

  it('updates block content, CSS styles, and template metadata', () => {
    let state = buildSeedState();
    const firstBlock = getActiveTemplate(state)!.blocks[0];

    state = editorReducer(state, {
      type: 'UPDATE_BLOCK',
      blockId: firstBlock.id,
      patch: { text: 'Updated Headline' },
    });
    expect(getActiveTemplate(state)!.blocks[0].text).toBe('Updated Headline');

    state = editorReducer(state, {
      type: 'UPDATE_STYLES',
      styles: 'body { background: #111; }',
    });
    expect(getActiveTemplate(state)!.styles).toBe('body { background: #111; }');

    state = editorReducer(state, {
      type: 'UPDATE_TEMPLATE_META',
      patch: { name: 'Renamed Campaign', status: 'PUBLISHED', tags: ['v2', 'launch'] },
    });
    const updated = getActiveTemplate(state)!;
    expect(updated.name).toBe('Renamed Campaign');
    expect(updated.status).toBe('PUBLISHED');
    expect(updated.metadata.tags).toEqual(['v2', 'launch']);
  });
});
