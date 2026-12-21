import { Pencil, TriangleAlert } from 'lucide-react';
import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ColumnHeader } from './ColumnHeader';
import { ValuePill } from '../ValuePill';
import {
  formatFieldValue,
  getCellValue,
  getRecordTitle,
  getOpenConflictsForCell,
  getOrderedFields,
  getPendingOperationsForCell,
} from '../../domain';
import type { FieldValue, WorkspaceField } from '../../model';
import { useSortedWorkspaceRecords } from '../../hooks/useSortedWorkspaceRecords';
import { useWorkspaceSelector } from '../../state';

/** Dense table grid with inline editing, layout controls, selection, sorting, and keyboard navigation. */
export function DataGrid() {
  const fields = useWorkspaceSelector((store) => store.fields);
  const fieldOrder = useWorkspaceSelector((store) => store.fieldOrder);
  const sort = useWorkspaceSelector((store) => store.sort);
  const selection = useWorkspaceSelector((store) => store.selection);
  const editingCell = useWorkspaceSelector((store) => store.editingCell);
  const conflicts = useWorkspaceSelector((store) => store.conflicts);
  const operationLog = useWorkspaceSelector((store) => store.operationLog);
  const selectCell = useWorkspaceSelector((store) => store.selectCell);
  const startEditing = useWorkspaceSelector((store) => store.startEditing);
  const updateEditingDraft = useWorkspaceSelector((store) => store.updateEditingDraft);
  const cancelEditing = useWorkspaceSelector((store) => store.cancelEditing);
  const commitEditing = useWorkspaceSelector((store) => store.commitEditing);
  const toggleRecordSelection = useWorkspaceSelector((store) => store.toggleRecordSelection);
  const setSort = useWorkspaceSelector((store) => store.setSort);
  const resizeColumn = useWorkspaceSelector((store) => store.resizeColumn);
  const reorderColumn = useWorkspaceSelector((store) => store.reorderColumn);
  const [auxiliaryStop, setAuxiliaryStop] = useState<string | null>(null);
  const restoreCell = useRef<HTMLTableCellElement | null>(null);

  const orderedFields = useMemo(
    () => getOrderedFields({ fields, fieldOrder }),
    [fields, fieldOrder],
  );
  const sortedRecords = useSortedWorkspaceRecords();

  useLayoutEffect(() => {
    if (!editingCell && restoreCell.current) {
      restoreCell.current.focus();
      restoreCell.current = null;
    }
  }, [editingCell]);

  const handleGridKeyDown = (event: KeyboardEvent<HTMLTableElement>): void => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || event.altKey || event.metaKey) {
      return;
    }
    const cell = target.closest('td, th');
    if (!(cell instanceof HTMLTableCellElement) || !target.matches('[data-grid-focus]')) {
      return;
    }

    if (cell.dataset.cellId && (event.key === 'Enter' || event.key === 'F2')) {
      event.preventDefault();
      startEditing();
      return;
    }

    const grid = event.currentTarget;
    const row = cell.parentElement;
    if (!(row instanceof HTMLTableRowElement)) return;
    let nextRow = row.rowIndex;
    let nextColumn = cell.cellIndex;
    switch (event.key) {
      case 'ArrowDown':
        nextRow++;
        break;
      case 'ArrowUp':
        nextRow--;
        break;
      case 'ArrowRight':
        nextColumn++;
        break;
      case 'ArrowLeft':
        nextColumn--;
        break;
      case 'Home':
        nextColumn = 0;
        if (event.ctrlKey) nextRow = 0;
        break;
      case 'End':
        nextColumn = row.cells.length - 1;
        if (event.ctrlKey) nextRow = grid.rows.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const nextCell = grid.rows[nextRow]?.cells[nextColumn];
    const nextTarget = nextCell?.matches('[data-grid-focus]')
      ? nextCell
      : nextCell?.querySelector<HTMLElement>('[data-grid-focus]');
    nextTarget?.focus();
  };

  const moveColumnLeft = (field: WorkspaceField): void => {
    const index = orderedFields.findIndex((candidate) => candidate.id === field.id);
    const target = orderedFields[index - 1];
    if (target) {
      void reorderColumn(field.id, target.id);
    }
  };

  const moveColumnRight = (field: WorkspaceField): void => {
    const index = orderedFields.findIndex((candidate) => candidate.id === field.id);
    const next = orderedFields[index + 1];
    if (next) {
      void reorderColumn(next.id, field.id);
    }
  };

  return (
    <section className="workspace-view" aria-label="Table view">
      <div className="grid-toolbar">
        <div>
          <strong>{sortedRecords.length}</strong> records
        </div>
        <div>
          <strong>{selection.selectedRecordIds.length}</strong> selected
        </div>
      </div>

      {sortedRecords.length === 0 ? (
        <div className="empty-state" role="status">
          <strong>No records available</strong>
          <span>The shared workspace document is empty.</span>
        </div>
      ) : null}

      <p className="sr-only" id="workspace-grid-keys">
        Use arrow keys to navigate, Enter to edit or open column controls, and Tab to leave the
        grid.
      </p>
      <div className="data-grid-shell">
        <table
          className="data-grid"
          role="grid"
          aria-label="Workspace records"
          aria-describedby="workspace-grid-keys"
          aria-multiselectable="true"
          onKeyDown={handleGridKeyDown}
        >
          <thead>
            <tr>
              <th
                className="row-selector-header"
                scope="col"
                aria-label="Row selection"
                data-grid-focus=""
                tabIndex={
                  auxiliaryStop === 'row-selection' ||
                  (auxiliaryStop === null && sortedRecords.length === 0)
                    ? 0
                    : -1
                }
                onFocus={() => setAuxiliaryStop('row-selection')}
              />
              {orderedFields.map((field, fieldIndex) => (
                <ColumnHeader
                  key={field.id}
                  field={field}
                  tabStop={auxiliaryStop === `header:${field.id}`}
                  sortDirection={sort?.fieldId === field.id ? sort.direction : undefined}
                  canMoveLeft={fieldIndex > 0}
                  canMoveRight={fieldIndex < orderedFields.length - 1}
                  onFocus={() => setAuxiliaryStop(`header:${field.id}`)}
                  onSort={() => setSort(field.id)}
                  onMoveLeft={() => moveColumnLeft(field)}
                  onMoveRight={() => moveColumnRight(field)}
                  onResize={(width) => {
                    void resizeColumn(field.id, width);
                  }}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedRecords.map((record) => {
              const isSelectedRecord = selection.selectedRecordIds.includes(record.id);

              return (
                <tr key={record.id} aria-selected={isSelectedRecord}>
                  <td role="gridcell" className="row-selector-cell">
                    <input
                      type="checkbox"
                      data-grid-focus=""
                      tabIndex={auxiliaryStop === `row:${record.id}` ? 0 : -1}
                      onFocus={() => setAuxiliaryStop(`row:${record.id}`)}
                      aria-label={`Select ${getRecordTitle(record)}`}
                      checked={isSelectedRecord}
                      onChange={() => toggleRecordSelection(record.id)}
                    />
                  </td>
                  {orderedFields.map((field) => {
                    const cell = { recordId: record.id, fieldId: field.id };
                    const value = getCellValue(record, field.id);
                    const selected =
                      selection.selectedCell.recordId === record.id &&
                      selection.selectedCell.fieldId === field.id;
                    const editing =
                      editingCell?.recordId === record.id && editingCell.fieldId === field.id;
                    const openConflicts = getOpenConflictsForCell(conflicts, cell);
                    const pendingOperations = getPendingOperationsForCell(operationLog, cell);

                    return (
                      <td
                        key={field.id}
                        role="gridcell"
                        tabIndex={selected && !editing && auxiliaryStop === null ? 0 : -1}
                        data-grid-focus=""
                        aria-selected={selected}
                        data-cell-id={`${record.id}:${field.id}`}
                        data-testid={`grid-cell-${record.id}-${field.id}`}
                        className={[
                          selected ? 'is-selected' : '',
                          openConflicts.length > 0 ? 'has-conflict' : '',
                          pendingOperations.length > 0 ? 'has-pending' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onFocus={(event) => {
                          if (event.target === event.currentTarget) {
                            setAuxiliaryStop(null);
                            selectCell(cell);
                          }
                        }}
                        onClick={() => selectCell(cell)}
                        onDoubleClick={() => startEditing(cell)}
                      >
                        {editing ? (
                          <InlineEditor
                            label={`Edit ${field.label} for ${getRecordTitle(record)}`}
                            value={editingCell.draftValue}
                            onChange={updateEditingDraft}
                            onCommit={() => {
                              void commitEditing();
                            }}
                            onCancel={cancelEditing}
                            onReturnFocus={(input) => {
                              restoreCell.current = input.closest('td');
                            }}
                          />
                        ) : (
                          <CellDisplay field={field} value={value} />
                        )}
                        {pendingOperations.length > 0 ? (
                          <>
                            <span className="cell-state-dot" aria-hidden="true" />
                            <span className="sr-only">Pending operation</span>
                          </>
                        ) : null}
                        {openConflicts.length > 0 ? (
                          <TriangleAlert
                            className="cell-conflict-icon"
                            size={15}
                            role="img"
                            aria-label="Conflict"
                          />
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

interface InlineEditorProps {
  readonly label: string;
  readonly onReturnFocus: (input: HTMLInputElement) => void;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onCommit: () => void;
  readonly onCancel: () => void;
}

function InlineEditor({
  label,
  value,
  onChange,
  onCommit,
  onCancel,
  onReturnFocus,
}: InlineEditorProps) {
  return (
    <input
      className="cell-editor"
      value={value}
      aria-label={label}
      autoFocus
      onChange={(event) => onChange(event.target.value)}
      onBlur={onCommit}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Enter') {
          event.preventDefault();
          onReturnFocus(event.currentTarget);
          onCommit();
        }
        if (event.key === 'Escape') {
          event.preventDefault();
          onReturnFocus(event.currentTarget);
          onCancel();
        }
      }}
    />
  );
}

interface CellDisplayProps {
  readonly field: WorkspaceField;
  readonly value: FieldValue;
}

function CellDisplay({ field, value }: CellDisplayProps) {
  const formattedValue = formatFieldValue(value);
  const option = field.options?.find((candidate) => candidate.value === formattedValue);

  if (option) {
    return <ValuePill option={option} />;
  }

  if (field.type === 'date' && formattedValue) {
    return <time dateTime={formattedValue}>{formattedValue}</time>;
  }

  if (field.type === 'number' && formattedValue) {
    return <span className="numeric-cell">{formattedValue}d</span>;
  }

  return (
    <span className={formattedValue ? 'cell-text' : 'cell-empty'}>
      {formattedValue || 'Empty'}
      {formattedValue ? null : <Pencil size={13} aria-hidden="true" />}
    </span>
  );
}
