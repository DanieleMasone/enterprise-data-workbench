# Testing And CI Guide

The validation strategy separates fast domain feedback from browser-level confidence. Each layer owns a different risk and avoids duplicating the same assertions everywhere.

## Test Layers

| Layer                  | Tooling                       | Primary responsibility                                                                 |
| ---------------------- | ----------------------------- | -------------------------------------------------------------------------------------- |
| Domain and state       | Vitest                        | Selectors, immutable mutations, operation creation, reconciliation and commands        |
| Components             | Testing Library + jsdom       | Accessible user behavior, editing, tabs, palette, inspector and theme state            |
| Persistence boundaries | Vitest + fake IndexedDB/mocks | Loading, saving and injected service contracts                                         |
| End to end             | Playwright                    | Production build, real browser UX, Pages base path and integrated desktop/mobile flows |

## Vitest And Testing Library

Vitest is the coverage-producing test runner. Tests live beside their modules or in the relevant workspace test area.

Unit and component tests should cover:

- Operation factories and immutable document mutations.
- Shared selectors and table/kanban/calendar projections.
- Store commands, optimistic updates and pending-count derivation.
- Persistence and sync boundaries through injected mocks.
- Reconciliation and local/remote conflict resolution.
- Inline editing commit/cancel, selection, sorting and column controls.
- Keyboard shortcuts, accessible view tabs and command-palette behavior.
- Sync inspector, theme preference and portfolio resource links.

Testing Library queries should prefer accessible roles, names and labels. Snapshot-only tests are not a substitute for behavioral assertions.

## Coverage

`npm run test:coverage` uses the V8 provider and emits text, HTML, JSON summary and LCOV output into ignored `coverage/`.

Current global thresholds:

| Metric     | Threshold |
| ---------- | --------: |
| Statements |       75% |
| Branches   |       65% |
| Functions  |       75% |
| Lines      |       75% |

The latest deployed HTML report is available at [GitHub Pages coverage](https://danielemasone.github.io/enterprise-data-workbench/coverage/). Coverage measures the Vitest suite; Playwright is not included in line coverage.

Vitest test files run serially to avoid worker-startup flakiness on constrained local and CI environments.

## Playwright

Playwright covers behavior that jsdom cannot validate reliably:

- Production Vite preview boot with `/enterprise-data-workbench/` as the base path.
- Critical browser-console errors.
- Desktop and Pixel 5 mobile layouts.
- Table, kanban and calendar tab switching.
- Persisted dark mode after reload.
- Real inline edit, operation log, sync and conflict flows.
- Command-palette keyboard interaction and focus.
- Public resource link targets and mobile horizontal overflow.
- Axe checks for supported WCAG 2.0, 2.1 and 2.2 A/AA rules. The installed axe-core exposes `target-size` under `wcag22aa`. Representative states include the light table, dark Kanban and Calendar, the palette with and without results, inline editing, pending sync, an open conflict, and the authored Guide. A 320 CSS pixel test also exercises the palette and click/tap Kanban moves.
- Browser behavior tests cover grid entry and exit, header controls, edit focus, pointer cancellation, modal focus and the same-task Kanban Escape regression.

Keep E2E tests focused on user-visible integration. Domain permutations, error branches and pure projection logic belong in Vitest.

### Flake Prevention

- Prefer `getByRole`, `getByLabel` and stable accessible names.
- Use seeded workspace data and injected deterministic services.
- Wait for visible state instead of fixed timeouts.
- Do not depend on external navigation; assert stable `href` values instead.
- Keep animation timing out of assertions.
- Capture traces on the first retry and screenshots/videos only for failures.
- Keep the browser matrix pragmatic: Chromium desktop and Chromium mobile emulation.

Playwright writes ignored `playwright-report/` and `test-results/` directories. CI uploads the HTML report only when the workflow fails and retains it for seven days.

## Manual accessibility checklist

Use the Pages build at its configured base path. Start with a fresh browser session and repeat the keyboard and contrast checks in light and dark themes. Axe coverage is limited to the rules and states it can measure.

1. With only the keyboard, use the skip link and Tab through the workbench. Check the focus indicator at grid boundaries, when scrolling cells into view, and after sorting, reordering, editing and resolving a conflict.
2. With VoiceOver and Safari or NVDA and Firefox, verify landmark and heading navigation in the workspace and Guide. Check that the selected tab, grid headers, cells, row selection and editor names are announced with context.
3. Open the palette from a cell. Check that background controls are absent from screen-reader navigation, combobox options and no-results feedback are announced, and closing or switching views restores focus predictably.
4. Move a Kanban card with the destination picker and verify the move announcement and focus on the relocated card. Start a keyboard drag and cancel with Escape. Check pending sync and conflict announcements, including recovery after a sync error.
5. Check browser zoom at 200% and 400%, text-only enlargement to 200% where supported, and the WCAG text-spacing overrides of line height 1.5, paragraph spacing 2, letter spacing 0.12em and word spacing 0.16em. Exercise the palette, grid controls and Guide links at narrow widths. Table scrolling should stay inside the table region.
6. In Windows High Contrast or another forced-colors environment and with reduced motion enabled, verify visible focus and selected, pending and drop-target states. Repeat the move and close actions on a physical touch device, including scrolling past drag handles without accidentally activating a move.
7. Open the generated TypeDoc and coverage links from both authored pages. Check keyboard navigation, zoom and layout independently because their markup is generated.

To repeat the browser accessibility regressions without retries:

```bash
npm run test:e2e -- e2e/accessibility.spec.ts --repeat-each=3 --retries=0
```

## TypeDoc

`npm run docs` generates the exported workspace API from `src/modules/workspace/index.ts` into ignored `docs/`. TypeDoc treats warnings as errors.

`docs/` is generated output. The primary end-user documentation is the React experience in `src/app/guide/`; committed Markdown in `guides/` is reserved for maintainer architecture and delivery detail.

The latest generated reference is published at [GitHub Pages TypeDoc](https://danielemasone.github.io/enterprise-data-workbench/docs/).

## Local Validation

Install dependencies and the browser once:

```bash
npm ci
npx playwright install chromium
```

Run individual checks:

```bash
npm run typecheck
npm run format:check
npm run lint
npm run test:coverage
npm run build
npm run docs
npm run test:e2e
npm run pages:reports
```

Run the local CI equivalent:

```bash
npm run ci
```

`npm run ci` validates and assembles reports locally; it does not deploy.

## GitHub Actions Workflow

`.github/workflows/ci.yml` contains one validation/build job and one dependent Pages deploy job.

### Pull Requests

Pull requests run:

1. `npm ci` with the setup-node npm cache.
2. Chromium installation through Playwright.
3. Formatting, type checking and zero-warning linting.
4. Vitest coverage.
5. The Vite production build, including the `/guide/` entry.
6. TypeDoc generation.
7. Playwright against the already-built Vite preview.
8. Pages artifact verification and assembly.

Pull requests do not configure, upload or deploy GitHub Pages.

### Main And Manual Dispatch

Pushes and manual dispatches on `main` run the same quality gates, then:

1. `actions/configure-pages` configures the Pages context.
2. `actions/upload-pages-artifact` uploads only `dist/`.
3. The dependent deploy job uses `actions/deploy-pages` with `pages: write` and `id-token: write`.

Concurrency cancels an older run for the same workflow/ref so stale Pages builds do not overlap.

The validation job has read-only repository access and checkout does not persist credentials.

## Code Scanning and Dependency Advisories

`.github/workflows/codeql.yml` uses CodeQL advanced setup on pushes to `main`, pull requests targeting `main`, and manual dispatch. Two parallel jobs scan `javascript-typescript` and `actions` with the default security query suites. Both use build mode `none`, so they analyze the checkout without installing npm dependencies or running the application build or tests.

Each analysis job reads repository contents and writes code-scanning results. It uses the pull request event for PR analysis and checks out with credential persistence disabled. Review results in GitHub Code scanning. The first hosted run should publish a result for each language. Manual dispatch is available once the workflow is on the default branch. If CodeQL default setup is active in repository settings, switch it to advanced setup before relying on this workflow. See [GitHub's advanced setup instructions](https://docs.github.com/en/code-security/how-tos/find-and-fix-code-vulnerabilities/configure-code-scanning/configuring-advanced-setup-for-code-scanning).

CodeQL examines source code and workflow definitions. `npm audit` checks the locked npm dependency tree for published advisories. Use `npm audit --omit=dev` to check the production dependency tree. Maintainers review advisories and apply dependency updates manually. Both activities are separate from the Pages deployment workflow.

## Published Artifact Layout

```text
dist/
  index.html            Vite application
  guide/index.html      Published React User Guide entry
  assets/               production JS/CSS
  docs/                 generated TypeDoc
  coverage/             generated coverage HTML
```

The app and both reports are one Pages artifact. No generated `dist/`, `docs/` or `coverage/` output is committed.

`npm run pages:reports` checks both Vite entry points, their JavaScript and stylesheet references under the configured base, the TypeDoc and coverage entry points, and the numeric `total.lines.pct` consumed by the README badge. It then copies the full report directories into `dist/`. Playwright separately exercises the application and guide in the browser and verifies link targets.

Stable published URLs:

- [Application](https://danielemasone.github.io/enterprise-data-workbench/)
- [User Guide](https://danielemasone.github.io/enterprise-data-workbench/guide/)
- [TypeDoc](https://danielemasone.github.io/enterprise-data-workbench/docs/)
- [Coverage](https://danielemasone.github.io/enterprise-data-workbench/coverage/)

## Artifact Strategy

- The Pages artifact contains only the deployable `dist/` tree.
- TypeDoc and coverage are published inside that artifact, not uploaded separately.
- Playwright reports are diagnostic CI artifacts on failure only.
- Generated outputs remain ignored locally and are recreated from source on every CI run.
