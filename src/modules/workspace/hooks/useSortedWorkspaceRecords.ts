import { useMemo } from 'react';
import { sortRecords } from '../domain';
import { useWorkspaceSelector } from '../state';

/** Derives the shared record ordering for each workspace projection without caching it in the document. */
export function useSortedWorkspaceRecords() {
  const records = useWorkspaceSelector((store) => store.records);
  const sort = useWorkspaceSelector((store) => store.sort);
  return useMemo(() => sortRecords(records, sort), [records, sort]);
}
