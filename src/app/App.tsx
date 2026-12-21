import { Command, LayoutGrid } from 'lucide-react';
import { useCallback, useEffect } from 'react';
import {
  CalendarView,
  CommandPalette,
  DataGrid,
  KanbanView,
  PresenceLayer,
  SyncInspector,
} from '../modules/workspace/components';
import { useKeyboardShortcuts } from '../modules/workspace';
import { WorkspaceStoreProvider, useWorkspaceSelector } from '../modules/workspace';
import type { WorkspaceViewMode } from '../modules/workspace';
import { UserGuidePage } from './guide/UserGuidePage';
import { usePersistedTheme } from './theme';
import {
  ArchitectureDiagram,
  CapabilityGrid,
  HeroSection,
  KeyboardHelp,
  QualityGateGrid,
  ResourceLinkGrid,
  SectionHeader,
  SiteHeader,
  ThemeToggle,
  ViewTabs,
  viewTabs,
} from './ui';

/** Root application shell for the enterprise data workbench. */
export function App() {
  if (isUserGuidePath(window.location.pathname)) {
    return <UserGuidePage />;
  }

  return (
    <WorkspaceStoreProvider>
      <WorkspaceApplication />
    </WorkspaceStoreProvider>
  );
}

/** Provider-bound application content used by the browser app and shell-level tests. */
export function WorkspaceApplication() {
  const hydrate = useWorkspaceSelector((store) => store.hydrate);
  const hydrated = useWorkspaceSelector((store) => store.hydrated);
  const activeView = useWorkspaceSelector((store) => store.activeView);
  const setActiveView = useWorkspaceSelector((store) => store.setActiveView);
  const commandPaletteOpen = useWorkspaceSelector((store) => store.commandPaletteOpen);
  const setCommandPaletteOpen = useWorkspaceSelector((store) => store.setCommandPaletteOpen);
  const flushSync = useWorkspaceSelector((store) => store.flushSync);
  const pendingCount = useWorkspaceSelector((store) => store.sync.pendingCount);
  const conflictCount = useWorkspaceSelector(
    (store) => store.conflicts.filter((conflict) => conflict.status === 'open').length,
  );
  const operationCount = useWorkspaceSelector((store) => store.operationLog.length);
  const recordCount = useWorkspaceSelector((store) => store.records.length);
  const [theme, setTheme] = usePersistedTheme();
  const openCommandPalette = useCallback(
    () => setCommandPaletteOpen(true),
    [setCommandPaletteOpen],
  );
  const restorePaletteFallback = useCallback(() => {
    document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  }, []);
  const syncNow = useCallback(() => {
    void flushSync();
  }, [flushSync]);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useKeyboardShortcuts({
    enabled: hydrated && !commandPaletteOpen,
    onCommandPalette: openCommandPalette,
    onSync: syncNow,
  });

  if (!hydrated) {
    return (
      <main className="app-loading" aria-live="polite">
        <LayoutGrid size={24} aria-hidden="true" />
        Loading workspace
      </main>
    );
  }

  return (
    <div className="app-shell" data-theme={theme}>
      <a className="skip-link" href="#workbench-title">
        Skip to workbench
      </a>
      <SiteHeader
        subtitle="Local-first operations with visible sync and reconciliation"
        actions={
          <>
            <span className="pending-badge" aria-label={`${pendingCount} pending operations`}>
              {pendingCount} pending
            </span>
            <ThemeToggle
              theme={theme}
              onToggle={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            />
            <button
              type="button"
              className="command-button"
              onClick={openCommandPalette}
              aria-label="Open command palette"
              aria-haspopup="dialog"
              aria-controls="workspace-command-palette"
            >
              <Command size={16} aria-hidden="true" />
              <span>Command</span>
            </button>
          </>
        }
      />

      <main className="page-main">
        <HeroSection
          recordCount={recordCount}
          operationCount={operationCount}
          pendingCount={pendingCount}
          conflictCount={conflictCount}
        />
        <CapabilityGrid />
        <WorkbenchDemo activeView={activeView} setActiveView={setActiveView} />
        <div className="showcase-lower-grid">
          <ArchitectureDiagram />
          <KeyboardHelp />
        </div>
        <QualityGateGrid />
        <ResourceLinkGrid />
      </main>

      <CommandPalette restoreFallback={restorePaletteFallback} />
    </div>
  );
}

interface WorkbenchDemoProps {
  readonly activeView: WorkspaceViewMode;
  readonly setActiveView: (view: WorkspaceViewMode) => void;
}

function WorkbenchDemo({ activeView, setActiveView }: WorkbenchDemoProps) {
  return (
    <section className="workbench-section" aria-labelledby="workbench-title">
      <SectionHeader
        id="workbench-title"
        focusTarget
        eyebrow="Interactive demo"
        icon={LayoutGrid}
        title="Data-heavy workbench"
        description="Switch views, edit records, inspect pending operations and simulate reconciliation conflicts."
        actions={<ViewTabs activeView={activeView} onChange={setActiveView} />}
      />

      <PresenceLayer />

      <div className="workspace-layout">
        {viewTabs.map(({ id }) => (
          <div
            key={id}
            id={`workspace-panel-${id}`}
            className="workspace-main"
            role="tabpanel"
            aria-labelledby={`workspace-tab-${id}`}
            hidden={activeView !== id}
            tabIndex={activeView === id ? 0 : undefined}
          >
            {activeView === id && id === 'table' ? <DataGrid /> : null}
            {activeView === id && id === 'kanban' ? <KanbanView /> : null}
            {activeView === id && id === 'calendar' ? <CalendarView /> : null}
          </div>
        ))}
        <SyncInspector />
      </div>
    </section>
  );
}

function isUserGuidePath(pathname: string): boolean {
  return /\/guide\/?$/.test(pathname);
}
