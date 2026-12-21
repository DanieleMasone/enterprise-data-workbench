import { Search } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { WorkspaceCommand } from '../../model';
import { useWorkspaceSelector } from '../../state';

interface CommandPaletteProps {
  readonly restoreFallback: () => void;
}

function isBackdrop(target: EventTarget, dialog: HTMLDialogElement, x: number, y: number): boolean {
  const bounds = dialog.getBoundingClientRect();
  return (
    target === dialog &&
    (x < bounds.left || x >= bounds.right || y < bounds.top || y >= bounds.bottom)
  );
}

/** Modal command search with input focus and listbox options announced through aria-activedescendant. */
export function CommandPalette({ restoreFallback }: CommandPaletteProps) {
  const open = useWorkspaceSelector((store) => store.commandPaletteOpen);
  const setOpen = useWorkspaceSelector((store) => store.setCommandPaletteOpen);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  const previousFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog) {
      previousFocus.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
      dialog.querySelector('input')?.focus();
      return () => dialog.close();
    }

    const previous = previousFocus.current;
    previousFocus.current = null;
    if (
      previous?.isConnected &&
      previous !== document.body &&
      !previous.closest('[hidden]') &&
      !previous.matches('[role="tab"][aria-selected="false"]')
    ) {
      previous.focus();
      if (document.activeElement === previous) {
        return;
      }
    }
    if (previous) {
      restoreFallback();
    }
  }, [open, restoreFallback]);

  const close = () => {
    pressedBackdrop.current = false;
    setOpen(false);
  };

  const handleTab = (event: KeyboardEvent<HTMLDialogElement>): void => {
    if (event.key !== 'Tab') {
      return;
    }
    const first = event.currentTarget.querySelector('input');
    const last = event.currentTarget.querySelector('button');
    if (event.shiftKey && event.target === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      id="workspace-command-palette"
      className="command-palette"
      aria-label="Command palette"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onKeyDown={handleTab}
      onPointerDown={(event) => {
        pressedBackdrop.current = isBackdrop(
          event.target,
          event.currentTarget,
          event.clientX,
          event.clientY,
        );
      }}
      onPointerCancel={() => {
        pressedBackdrop.current = false;
      }}
      onClick={(event) => {
        if (
          pressedBackdrop.current &&
          isBackdrop(event.target, event.currentTarget, event.clientX, event.clientY)
        )
          close();
        pressedBackdrop.current = false;
      }}
    >
      {open ? <CommandSearch close={close} /> : null}
    </dialog>
  );
}

function CommandSearch({ close }: { readonly close: () => void }) {
  const setActiveView = useWorkspaceSelector((store) => store.setActiveView);
  const flushSync = useWorkspaceSelector((store) => store.flushSync);
  const simulateSelectedCellConflict = useWorkspaceSelector(
    (store) => store.simulateSelectedCellConflict,
  );
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const commands: WorkspaceCommand[] = [
    {
      id: 'view-table',
      label: 'Open table view',
      keywords: ['grid', 'records', 'spreadsheet'],
      execute: () => setActiveView('table'),
    },
    {
      id: 'view-kanban',
      label: 'Open kanban view',
      keywords: ['board', 'status', 'drag'],
      execute: () => setActiveView('kanban'),
    },
    {
      id: 'view-calendar',
      label: 'Open calendar view',
      keywords: ['date', 'schedule', 'due'],
      execute: () => setActiveView('calendar'),
    },
    {
      id: 'sync-now',
      label: 'Sync pending operations',
      keywords: ['save', 'reconcile', 'server'],
      execute: flushSync,
    },
    {
      id: 'simulate-conflict',
      label: 'Simulate conflict on selected cell',
      keywords: ['remote', 'presence', 'collision'],
      execute: simulateSelectedCellConflict,
    },
  ];

  const normalizedQuery = query.trim().toLowerCase();
  const visibleCommands = commands.filter((command) =>
    [command.label, ...command.keywords].some((value) =>
      value.toLowerCase().includes(normalizedQuery),
    ),
  );
  const activeCommand = visibleCommands[activeIndex];
  const optionId = (id: string) => `workspace-command-${id}`;

  const activeOptionId = activeCommand ? optionId(activeCommand.id) : undefined;
  useEffect(() => {
    if (activeOptionId) {
      document.getElementById(activeOptionId)?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [activeOptionId]);

  const executeCommand = (command: WorkspaceCommand): void => {
    void command.execute();
    close();
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing || !activeCommand) {
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((index) =>
        Math.max(0, Math.min(visibleCommands.length - 1, index + direction)),
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      executeCommand(activeCommand);
    }
  };

  return (
    <>
      <div className="command-palette-search">
        <Search size={18} aria-hidden="true" />
        <input
          role="combobox"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleSearchKeyDown}
          aria-label="Search commands"
          aria-autocomplete="list"
          aria-expanded={visibleCommands.length > 0}
          aria-controls="workspace-command-results"
          aria-activedescendant={activeOptionId}
          placeholder="Search commands"
        />
        <button type="button" className="secondary-action" onClick={close}>
          Close
        </button>
      </div>
      <div
        id="workspace-command-results"
        className="command-palette-list"
        role="listbox"
        aria-label="Commands"
        hidden={visibleCommands.length === 0}
      >
        {visibleCommands.map((command, index) => (
          <div
            key={command.id}
            id={optionId(command.id)}
            role="option"
            aria-selected={index === activeIndex}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => executeCommand(command)}
          >
            {command.label}
          </div>
        ))}
      </div>
      <p className={visibleCommands.length ? 'sr-only' : 'command-palette-empty'} role="status">
        {visibleCommands.length === 0 ? 'No commands found' : ''}
      </p>
    </>
  );
}
