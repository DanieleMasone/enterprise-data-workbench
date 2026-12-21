import { Check, RefreshCw, RotateCcw, ServerCog, TriangleAlert } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import { formatFieldValue } from '../../domain';
import { useWorkspaceSelector } from '../../state';

/** Inspector for explicit sync state, pending operations, and conflict resolution. */
export function SyncInspector() {
  const sync = useWorkspaceSelector((store) => store.sync);
  const operationLog = useWorkspaceSelector((store) => store.operationLog);
  const conflicts = useWorkspaceSelector((store) => store.conflicts);
  const flushSync = useWorkspaceSelector((store) => store.flushSync);
  const resolveConflict = useWorkspaceSelector((store) => store.resolveConflict);
  const simulateSelectedCellConflict = useWorkspaceSelector(
    (store) => store.simulateSelectedCellConflict,
  );
  const pendingOperations = operationLog.filter((operation) => operation.status === 'pending');
  const recentOperations = operationLog.slice(-6).reverse();
  const openConflicts = conflicts.filter((conflict) => conflict.status === 'open');
  const canSync = sync.mode !== 'syncing' && sync.pendingCount > 0;
  const conflictTrigger = useRef<HTMLButtonElement>(null);
  const resolvingConflict = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (
      resolvingConflict.current &&
      !conflicts.some(
        (conflict) => conflict.id === resolvingConflict.current && conflict.status === 'open',
      )
    ) {
      resolvingConflict.current = null;
      conflictTrigger.current?.focus();
    }
  }, [conflicts]);

  const chooseResolution = (id: string, choice: 'local' | 'remote') => {
    resolvingConflict.current = id;
    void resolveConflict(id, choice);
  };

  return (
    <aside className="sync-inspector" aria-label="Sync inspector">
      <p className="sr-only" aria-live="polite">
        Sync status is {sync.mode}. {sync.pendingCount} pending operations and{' '}
        {openConflicts.length} open conflicts.
      </p>
      <header>
        <ServerCog size={19} aria-hidden="true" />
        <div>
          <h2>Sync</h2>
          <p>{sync.mode}</p>
        </div>
      </header>

      <div className="sync-metrics">
        <div>
          <span>Pending</span>
          <strong>{sync.pendingCount}</strong>
        </div>
        <div>
          <span>Conflicts</span>
          <strong>{openConflicts.length}</strong>
        </div>
      </div>

      <div className="sync-actions">
        <button
          type="button"
          className="primary-action"
          onClick={() => {
            if (canSync) void flushSync();
          }}
          aria-disabled={!canSync}
        >
          <RefreshCw size={15} aria-hidden="true" />
          Sync
        </button>
        <button
          type="button"
          className="secondary-action"
          ref={conflictTrigger}
          onClick={simulateSelectedCellConflict}
        >
          <TriangleAlert size={15} aria-hidden="true" />
          Conflict
        </button>
      </div>

      {sync.error ? (
        <p className="sync-error" role="alert">
          {sync.error}
        </p>
      ) : null}

      <section className="inspector-section" aria-label="Pending operations">
        <h3>Pending operations</h3>
        {sync.pendingCount === 0 ? <p className="muted">No pending operations</p> : null}
        <ol className="operation-list">
          {pendingOperations.slice(-5).map((operation) => (
            <li key={operation.id}>
              <span>{operation.type}</span>
              <code>{operation.id}</code>
            </li>
          ))}
        </ol>
      </section>

      <section className="inspector-section" aria-label="Operation log">
        <h3>Operation log</h3>
        {recentOperations.length === 0 ? <p className="muted">No operations recorded yet</p> : null}
        <ol className="operation-list">
          {recentOperations.map((operation) => (
            <li key={operation.id}>
              <span>{operation.type}</span>
              <code>{operation.status}</code>
            </li>
          ))}
        </ol>
      </section>

      <section className="inspector-section" aria-label="Conflicts">
        <h3>Conflicts</h3>
        {openConflicts.length === 0 ? <p className="muted">No open conflicts</p> : null}
        <ol className="conflict-list">
          {openConflicts.map((conflict) => (
            <li key={conflict.id}>
              <p>{conflict.message}</p>
              <dl>
                <div>
                  <dt>Local</dt>
                  <dd>{formatFieldValue(conflict.localValue) || 'Empty'}</dd>
                </div>
                <div>
                  <dt>Remote</dt>
                  <dd>{formatFieldValue(conflict.remoteValue) || 'Empty'}</dd>
                </div>
              </dl>
              <div className="conflict-actions">
                <button type="button" onClick={() => chooseResolution(conflict.id, 'local')}>
                  <Check size={14} aria-hidden="true" />
                  Local
                </button>
                <button type="button" onClick={() => chooseResolution(conflict.id, 'remote')}>
                  <RotateCcw size={14} aria-hidden="true" />
                  Remote
                </button>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </aside>
  );
}
