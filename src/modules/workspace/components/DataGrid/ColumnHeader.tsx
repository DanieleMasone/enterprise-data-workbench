import {
  ArrowDownAZ,
  ArrowUpZA,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Minus,
  Plus,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { WorkspaceField } from '../../model';

const resizeStep = 16;

interface ColumnHeaderProps {
  readonly field: WorkspaceField;
  readonly tabStop: boolean;
  readonly sortDirection?: 'asc' | 'desc';
  readonly canMoveLeft: boolean;
  readonly canMoveRight: boolean;
  readonly onFocus: () => void;
  readonly onSort: () => void;
  readonly onMoveLeft: () => void;
  readonly onMoveRight: () => void;
  readonly onResize: (width: number) => void;
}

/** Grid header with an explicit keyboard mode for sort, reorder, and resize controls. */
export function ColumnHeader({
  field,
  tabStop,
  sortDirection,
  canMoveLeft,
  canMoveRight,
  onFocus,
  onSort,
  onMoveLeft,
  onMoveRight,
  onResize,
}: ColumnHeaderProps) {
  const [controlsActive, setControlsActive] = useState(false);
  const [draftWidth, setDraftWidth] = useState<number | null>(null);
  const drag = useRef<{ pointerId: number; x: number; width: number } | null>(null);

  const pointerWidth = (pointerId: number, x: number) =>
    drag.current?.pointerId === pointerId
      ? Math.max(field.minWidth, drag.current.width + x - drag.current.x)
      : null;

  const clearDrag = (pointerId: number) => {
    if (drag.current?.pointerId === pointerId) {
      drag.current = null;
      setDraftWidth(null);
    }
  };

  const controlTabIndex = controlsActive ? 0 : -1;
  return (
    <th
      scope="col"
      data-grid-focus=""
      tabIndex={tabStop && !controlsActive ? 0 : -1}
      aria-sort={
        sortDirection === 'asc' ? 'ascending' : sortDirection === 'desc' ? 'descending' : undefined
      }
      style={{ width: draftWidth ?? field.width, minWidth: field.minWidth }}
      onFocus={(event) => {
        onFocus();
        setControlsActive(event.target !== event.currentTarget);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setControlsActive(false);
      }}
      onKeyDown={(event) => {
        const header = event.currentTarget;
        if (event.target === header && (event.key === 'Enter' || event.key === 'F2')) {
          event.preventDefault();
          header.querySelector('button')?.focus();
        } else if (event.target !== header && event.key === 'Escape') {
          event.preventDefault();
          header.focus();
        }
      }}
    >
      <div className="column-header">
        <button
          type="button"
          className="column-title"
          tabIndex={controlTabIndex}
          onClick={onSort}
          aria-label={`Sort by ${field.label}`}
          title={`Sort by ${field.label}`}
        >
          <span>{field.label}</span>
          {sortDirection === 'asc' ? (
            <ArrowDownAZ size={15} aria-hidden="true" />
          ) : (
            <ArrowUpZA size={15} aria-hidden="true" />
          )}
        </button>
        <div className="column-actions">
          <button
            type="button"
            className="icon-button"
            tabIndex={controlTabIndex}
            aria-disabled={!canMoveLeft}
            onClick={() => {
              if (canMoveLeft) onMoveLeft();
            }}
            aria-label={`Move ${field.label} left`}
          >
            <ChevronLeft size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button"
            tabIndex={controlTabIndex}
            aria-disabled={!canMoveRight}
            onClick={() => {
              if (canMoveRight) onMoveRight();
            }}
            aria-label={`Move ${field.label} right`}
          >
            <ChevronRight size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button"
            tabIndex={controlTabIndex}
            aria-disabled={field.width <= field.minWidth}
            onClick={() => {
              if (field.width > field.minWidth) onResize(field.width - resizeStep);
            }}
            aria-label={`Narrow ${field.label}`}
          >
            <Minus size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-button"
            tabIndex={controlTabIndex}
            onClick={() => onResize(field.width + resizeStep)}
            aria-label={`Widen ${field.label}`}
          >
            <Plus size={15} aria-hidden="true" />
          </button>
          <span
            className="resize-handle"
            aria-hidden="true"
            title={`Drag to resize ${field.label}`}
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0 || drag.current) return;
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = { pointerId: event.pointerId, x: event.clientX, width: field.width };
            }}
            onPointerMove={(event) => {
              const width = pointerWidth(event.pointerId, event.clientX);
              if (width !== null) setDraftWidth(width);
            }}
            onPointerUp={(event) => {
              const width = pointerWidth(event.pointerId, event.clientX);
              clearDrag(event.pointerId);
              if (width !== null && width !== field.width) onResize(width);
            }}
            onPointerCancel={(event) => clearDrag(event.pointerId)}
            onLostPointerCapture={(event) => clearDrag(event.pointerId)}
          >
            <GripVertical size={14} />
          </span>
        </div>
      </div>
    </th>
  );
}
