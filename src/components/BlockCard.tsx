import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  GripVertical,
  ImageOff,
  Trash2,
} from 'lucide-react';
import type { EmailBlock } from '../types/template';
import { parseButtonText } from '../utils/jsonSchema';
import { sanitizeHtml, sanitizeUrl } from '../utils/sanitizer';
import { interpolateVariables } from '../utils/variables';
import { getBlockTypeIcon } from './ComponentPalette';

interface BlockCardProps {
  block: EmailBlock;
  index: number;
  totalBlocks: number;
  isSelected: boolean;
  isDropTargetBefore?: boolean;
  variablePreviewEnabled: boolean;
  sampleVariables: Record<string, string>;
  onSelect: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

const BLOCK_TYPE_LABELS: Record<EmailBlock['type'], string> = {
  header: 'Header',
  paragraph: 'Paragraph',
  image: 'Image',
  button: 'Button',
  divider: 'Divider',
  column: 'Column',
  rawHtml: 'Raw HTML',
};

export function BlockCard({
  block,
  index,
  totalBlocks,
  isSelected,
  isDropTargetBefore = false,
  variablePreviewEnabled,
  sampleVariables,
  onSelect,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onDelete,
}: BlockCardProps) {
  const [imageFailed, setImageFailed] = useState(false);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: block.id,
    data: {
      source: 'canvas',
      block,
      index,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const displayText = interpolateVariables(
    block.text,
    sampleVariables,
    variablePreviewEnabled
  );

  const renderBlockPreviewBody = () => {
    switch (block.type) {
      case 'header':
        return (
          <div className="canvas-preview-header">
            {displayText || <span className="muted-placeholder">Empty header</span>}
          </div>
        );

      case 'paragraph':
        return (
          <p className="canvas-preview-paragraph">
            {displayText || <span className="muted-placeholder">Empty paragraph</span>}
          </p>
        );

      case 'image': {
        const safeSrc = sanitizeUrl(displayText, { allowDataImage: true, fallback: '' });
        if (!safeSrc || imageFailed) {
          return (
            <div className="canvas-image-fallback">
              <ImageOff size={20} />
              <div>
                <div className="fallback-title">
                  {safeSrc ? 'Image unavailable locally' : 'No image URL set'}
                </div>
                <div className="fallback-url mono">{displayText || 'Add URL in inspector'}</div>
              </div>
            </div>
          );
        }
        return (
          <div className="canvas-preview-image-wrap">
            <img
              src={safeSrc}
              alt={block.alt ?? 'Template visual'}
              onError={() => setImageFailed(true)}
              onLoad={() => setImageFailed(false)}
            />
          </div>
        );
      }

      case 'button': {
        const { label, url } = parseButtonText(displayText);
        return (
          <div className="canvas-preview-button-wrap">
            <span className="canvas-preview-button">{label}</span>
            <span className="canvas-preview-button-url mono">{url}</span>
          </div>
        );
      }

      case 'divider':
        return <div className="canvas-preview-divider" />;

      case 'column':
        return (
          <div className="canvas-preview-column">
            <span className="column-badge">50% Column</span>
            <p>{displayText || <span className="muted-placeholder">Empty column</span>}</p>
          </div>
        );

      case 'rawHtml':
        return (
          <div
            className="canvas-preview-rawhtml"
            dangerouslySetInnerHTML={{
              __html:
                sanitizeHtml(displayText) ||
                '<span class="muted-placeholder">Empty Raw HTML</span>',
            }}
          />
        );
    }
  };

  return (
    <div className="canvas-block-slot">
      {isDropTargetBefore && <div className="drop-insertion-line" />}
      <div
        ref={setNodeRef}
        style={style}
        className={`canvas-block ${isSelected ? 'is-selected' : ''} ${isDragging ? 'is-dragging' : ''}`}
        onClick={onSelect}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect();
          }
        }}
        aria-label={`${BLOCK_TYPE_LABELS[block.type]} block ${index + 1}`}
      >
        <div className="canvas-block-toolbar">
          <div className="canvas-block-meta">
            <button
              type="button"
              className="drag-handle"
              {...attributes}
              {...listeners}
              onClick={(e) => e.stopPropagation()}
              title="Drag to reorder"
              aria-label="Drag to reorder block"
            >
              <GripVertical size={15} />
            </button>
            <span className="block-type-chip">
              {getBlockTypeIcon(block.type)}
              <span>{BLOCK_TYPE_LABELS[block.type]}</span>
            </span>
          </div>

          <div
            className="canvas-block-actions"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="icon-action"
              onClick={onMoveUp}
              disabled={index === 0}
              title="Move up"
              aria-label="Move block up"
            >
              <ArrowUp size={13} />
            </button>
            <button
              type="button"
              className="icon-action"
              onClick={onMoveDown}
              disabled={index === totalBlocks - 1}
              title="Move down"
              aria-label="Move block down"
            >
              <ArrowDown size={13} />
            </button>
            <button
              type="button"
              className="icon-action"
              onClick={onDuplicate}
              title="Duplicate block"
              aria-label="Duplicate block"
            >
              <Copy size={13} />
            </button>
            <button
              type="button"
              className="icon-action danger"
              onClick={onDelete}
              title="Remove block"
              aria-label="Remove block"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>

        <div className="canvas-block-body">{renderBlockPreviewBody()}</div>
      </div>
    </div>
  );
}
