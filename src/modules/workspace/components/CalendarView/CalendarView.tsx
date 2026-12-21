import { CalendarDays } from 'lucide-react';
import { useMemo } from 'react';
import { formatFieldValue, getCellValue, getRecordTitle, groupRecordsByDate } from '../../domain';
import { useSortedWorkspaceRecords } from '../../hooks/useSortedWorkspaceRecords';

/** Calendar projection that groups the shared records by their due date field. */
export function CalendarView() {
  const sortedRecords = useSortedWorkspaceRecords();
  const groups = useMemo(() => groupRecordsByDate(sortedRecords, 'dueDate'), [sortedRecords]);
  const sortedDates = Object.keys(groups).sort();

  return (
    <section className="workspace-view" aria-label="Calendar view">
      {sortedDates.length === 0 ? (
        <div className="empty-state" role="status">
          <strong>No scheduled records</strong>
          <span>Add due dates to records to populate this projection.</span>
        </div>
      ) : null}
      <div className="calendar-board">
        {sortedDates.map((date) => (
          <section key={date} className="calendar-day" aria-label={date}>
            <header>
              <CalendarDays size={18} aria-hidden="true" />
              <h2>{date}</h2>
              <strong>{groups[date]?.length ?? 0}</strong>
            </header>
            <div className="calendar-items">
              {(groups[date] ?? []).map((record) => (
                <article key={record.id} className="calendar-item">
                  <h3>{getRecordTitle(record)}</h3>
                  <p>
                    {formatFieldValue(getCellValue(record, 'owner'))} -{' '}
                    {formatFieldValue(getCellValue(record, 'status'))}
                  </p>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </section>
  );
}
