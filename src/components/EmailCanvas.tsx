import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Layers, PlusCircle } from 'lucide-react';
import type { BlockType, EmailTemplate } from '../types/template';
import { BlockCard } from './BlockCard';

interface EmailCanvasProps {
  template: EmailTemplate | undefined;
  selectedBlockId: string | null;
  overBlockId: string | null;
  isPaletteDragging: boolean;
  variablePreviewEnabled: boolean;
  sampleVariables: Record<string, string>;
  onSelectBlock: (blockId: string | null) => void;
  onMoveBlock: (fromIndex: number, toIndex: number) => void;
  onDuplicateBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onQuickAdd: (blockType: BlockType) => void;
}

export function EmailCanvas({
  template,
  selectedBlockId,
  overBlockId,
  isPaletteDragging,
  variablePreviewEnabled,
  sampleVariables,
  onSelectBlock,
  onMoveBlock,
  onDuplicateBlock,
  onDeleteBlock,
  onQuickAdd,
}: EmailCanvasProps) {
  const { setNodeRef: setDropZoneRef, isOver } = useDroppable({
    id: 'email-canvas-dropzone',
    data: { source: 'canvas-dropzone' },
  });

  if (!template) {
    return (
      <section className="panel panel-center empty-state-panel">
        <Layers size={36} />
        <h3>No template selected</h3>
        <p>Load user_templates.json or create a new template to start editing.</p>
      </section>
    );
  }

  const blockIds = template.blocks.map((b) => b.id);

  return (
    <section className="panel panel-center" aria-label="Email visual canvas">
      <div className="panel-header canvas-header">
        <div>
          <h2>Visual Canvas</h2>
          <p className="panel-subtitle">
            {template.blocks.length} {template.blocks.length === 1 ? 'block' : 'blocks'} •
            Drag blocks to add or reorder
          </p>
        </div>
        <div className="canvas-quick-pills">
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => onQuickAdd('header')}
          >
            + Header
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => onQuickAdd('paragraph')}
          >
            + Text
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => onQuickAdd('button')}
          >
            + Button
          </button>
        </div>
      </div>

      <div
        ref={setDropZoneRef}
        className={`canvas-scroll ${isOver && isPaletteDragging ? 'is-drop-active' : ''}`}
      >
        <div className="canvas-sheet">
          {template.blocks.length === 0 ? (
            <div className="canvas-empty-drop">
              <PlusCircle size={28} />
              <h4>Drop content blocks here</h4>
              <p>
                Drag any block from the left palette or click a quick-add button above to
                build your email.
              </p>
            </div>
          ) : (
            <SortableContext items={blockIds} strategy={verticalListSortingStrategy}>
              <div className="canvas-block-list">
                {template.blocks.map((block, index) => (
                  <BlockCard
                    key={block.id}
                    block={block}
                    index={index}
                    totalBlocks={template.blocks.length}
                    isSelected={block.id === selectedBlockId}
                    isDropTargetBefore={isPaletteDragging && overBlockId === block.id}
                    variablePreviewEnabled={variablePreviewEnabled}
                    sampleVariables={sampleVariables}
                    onSelect={() => onSelectBlock(block.id)}
                    onMoveUp={() => onMoveBlock(index, index - 1)}
                    onMoveDown={() => onMoveBlock(index, index + 1)}
                    onDuplicate={() => onDuplicateBlock(block.id)}
                    onDelete={() => onDeleteBlock(block.id)}
                  />
                ))}
              </div>
            </SortableContext>
          )}

          {isPaletteDragging && template.blocks.length > 0 && (
            <div className={`canvas-append-zone ${overBlockId === 'email-canvas-dropzone' ? 'active' : ''}`}>
              Drop here to append at bottom
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
