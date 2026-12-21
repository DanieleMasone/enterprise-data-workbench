import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { ArrowRight, GripVertical } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ValuePill } from '../ValuePill';
import {
  findField,
  formatFieldValue,
  getCellValue,
  getRecordTitle,
  groupRecordsByStatus,
} from '../../domain';
import type { FieldOption, WorkbenchRecord } from '../../model';
import { useSortedWorkspaceRecords } from '../../hooks/useSortedWorkspaceRecords';
import { useWorkspaceSelector } from '../../state';
import { KanbanKeyboardSensor } from './KanbanKeyboardSensor';

const kanbanSensors = [
  { sensor: PointerSensor, options: {} },
  { sensor: KanbanKeyboardSensor, options: {} },
];

/** Kanban projection of the shared record model with domain-level status movement. */
export function KanbanView() {
  const fields = useWorkspaceSelector((store) => store.fields);
  const records = useWorkspaceSelector((store) => store.records);
  const moveRecordToStatus = useWorkspaceSelector((store) => store.moveRecordToStatus);
  const statusField = findField(fields, 'status');
  const [announcement, setAnnouncement] = useState('');
  const focusMovedCard = useRef<string | null>(null);
  const sortedRecords = useSortedWorkspaceRecords();
  const groups = useMemo(
    () => (statusField ? groupRecordsByStatus(sortedRecords, statusField) : {}),
    [sortedRecords, statusField],
  );

  useLayoutEffect(() => {
    if (focusMovedCard.current) {
      document.getElementById(`kanban-destination-${focusMovedCard.current}`)?.focus();
      focusMovedCard.current = null;
    }
  }, [groups]);

  const options = statusField?.options;
  if (!options) {
    return <section className="workspace-view">Status field is not configured.</section>;
  }

  const moveCard = (recordId: string, status: string, restoreFocus = false): void => {
    const record = records.find((candidate) => candidate.id === recordId);
    const destination = options.find((option) => option.value === status);
    if (!record || !destination || getCellValue(record, 'status') === status) {
      return;
    }
    if (restoreFocus) focusMovedCard.current = recordId;
    void moveRecordToStatus(recordId, status);
    setAnnouncement(`${getRecordTitle(record)} moved to ${destination.label}.`);
  };

  const handleDragEnd = (event: DragEndEvent): void => {
    const recordId = event.active.data.current?.recordId;
    const nextStatus = event.over?.id;
    if (typeof recordId === 'string' && typeof nextStatus === 'string') {
      moveCard(recordId, nextStatus);
    }
  };

  return (
    <section className="workspace-view" aria-label="Kanban view">
      <p className="sr-only" role="status">
        {announcement}
      </p>
      <DndContext sensors={kanbanSensors} onDragEnd={handleDragEnd}>
        <div className="kanban-board">
          {options.map((option) => (
            <KanbanColumn
              key={option.value}
              option={option}
              records={groups[option.value] ?? []}
              destinations={options.filter((candidate) => candidate.value !== option.value)}
              onMove={(recordId, status) => moveCard(recordId, status, true)}
            />
          ))}
        </div>
      </DndContext>
    </section>
  );
}

interface KanbanColumnProps {
  readonly option: FieldOption;
  readonly records: readonly WorkbenchRecord[];
  readonly destinations: readonly FieldOption[];
  readonly onMove: (recordId: string, status: string) => void;
}

function KanbanColumn({ option, records, destinations, onMove }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: option.value });

  return (
    <section
      ref={setNodeRef}
      className={`kanban-column ${isOver ? 'is-over' : ''}`}
      aria-label={`${option.label} column`}
    >
      <header className="kanban-column-header">
        <ValuePill option={option} />
        <strong>{records.length}</strong>
      </header>
      <div className="kanban-column-list">
        {records.length === 0 ? <p className="empty-column">No records in this status</p> : null}
        {records.map((record) => (
          <KanbanCard key={record.id} record={record} destinations={destinations} onMove={onMove} />
        ))}
      </div>
    </section>
  );
}

interface KanbanCardProps {
  readonly record: WorkbenchRecord;
  readonly destinations: readonly FieldOption[];
  readonly onMove: (recordId: string, status: string) => void;
}

function KanbanCard({ record, destinations, onMove }: KanbanCardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } =
    useDraggable({
      id: record.id,
      data: { recordId: record.id },
    });
  const [destination, setDestination] = useState('');
  const title = getRecordTitle(record);
  const style = {
    transform: CSS.Translate.toString(transform),
  };

  return (
    <article
      ref={setNodeRef}
      className={`kanban-card ${isDragging ? 'is-dragging' : ''}`}
      style={style}
    >
      <div className="kanban-card-heading">
        <h3>{title}</h3>
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="inline-action kanban-drag-handle"
          aria-label={`Drag ${title}`}
          title="Drag card"
          {...attributes}
          {...listeners}
        >
          <GripVertical size={16} aria-hidden="true" />
        </button>
      </div>
      <dl>
        <div>
          <dt>Owner</dt>
          <dd>{formatFieldValue(getCellValue(record, 'owner'))}</dd>
        </div>
        <div>
          <dt>Due</dt>
          <dd>{formatFieldValue(getCellValue(record, 'dueDate'))}</dd>
        </div>
      </dl>
      {destinations.length > 0 ? (
        <div className="kanban-move">
          <select
            id={`kanban-destination-${record.id}`}
            aria-label={`Destination for ${title}`}
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
          >
            <option value="">Move to…</option>
            {destinations.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="inline-action"
            disabled={!destination}
            onClick={() => onMove(record.id, destination)}
            aria-label={`Move ${title}`}
          >
            <ArrowRight size={14} aria-hidden="true" />
            Move
          </button>
        </div>
      ) : null}
    </article>
  );
}
