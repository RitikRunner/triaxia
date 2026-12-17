import { useDraggable } from '@dnd-kit/core';
import {
  AlignLeft,
  Code2,
  Columns2,
  Heading1,
  Image as ImageIcon,
  Minus,
  MousePointerClick,
  Plus,
} from 'lucide-react';
import type { BlockType, PaletteItemDefinition } from '../types/template';
import { PALETTE_ITEMS } from '../utils/defaults';

interface ComponentPaletteProps {
  onQuickAdd: (blockType: BlockType) => void;
}

export function getBlockTypeIcon(type: BlockType) {
  switch (type) {
    case 'header':
      return <Heading1 size={16} />;
    case 'paragraph':
      return <AlignLeft size={16} />;
    case 'image':
      return <ImageIcon size={16} />;
    case 'button':
      return <MousePointerClick size={16} />;
    case 'divider':
      return <Minus size={16} />;
    case 'column':
      return <Columns2 size={16} />;
    case 'rawHtml':
      return <Code2 size={16} />;
  }
}

function DraggablePaletteItem({
  item,
  onQuickAdd,
}: {
  item: PaletteItemDefinition;
  onQuickAdd: (blockType: BlockType) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${item.type}`,
    data: {
      source: 'palette',
      blockType: item.type,
    },
  });

  return (
    <div
      ref={setNodeRef}
      className={`palette-item ${isDragging ? 'is-dragging' : ''}`}
      {...attributes}
      {...listeners}
    >
      <div className="palette-item-icon">{getBlockTypeIcon(item.type)}</div>
      <div className="palette-item-info">
        <div className="palette-item-label">{item.label}</div>
        <div className="palette-item-desc">{item.description}</div>
      </div>
      <button
        type="button"
        className="palette-quick-add"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onQuickAdd(item.type);
        }}
        title={`Add ${item.label} block`}
        aria-label={`Add ${item.label} block`}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}

export function ComponentPalette({ onQuickAdd }: ComponentPaletteProps) {
  return (
    <aside className="panel panel-left" aria-label="Content blocks palette">
      <div className="panel-header">
        <div>
          <h2>Content Blocks</h2>
          <p className="panel-subtitle">Drag onto canvas or click +</p>
        </div>
      </div>

      <div className="palette-list">
        {PALETTE_ITEMS.map((item) => (
          <DraggablePaletteItem key={item.type} item={item} onQuickAdd={onQuickAdd} />
        ))}
      </div>

      <div className="palette-tip">
        <strong>Tip:</strong> Place two <code>Column</code> blocks next to each other to
        render a responsive 2-column layout using <code>.columns</code> CSS.
      </div>
    </aside>
  );
}
