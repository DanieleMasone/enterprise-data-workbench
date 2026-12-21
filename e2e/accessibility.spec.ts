import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const appPath = process.env.VITE_BASE_PATH ?? '/enterprise-data-workbench/';

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  expect(
    violations.map(({ id, help, nodes }) => ({
      id,
      help,
      targets: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })),
    })),
  ).toEqual([]);
}

test('checks workspace and guide accessibility in representative states', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'chromium-desktop', 'Behavioral tests cover both viewports.');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(appPath);
  await expect(page.getByRole('grid')).toBeVisible();
  await expectNoViolations(page);

  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();
  await page.getByRole('tab', { name: 'Kanban' }).click();
  await expect(page.getByRole('tabpanel', { name: 'Kanban' })).toBeVisible();
  await expectNoViolations(page);

  const dragHandle = page.getByRole('button', { name: 'Drag Revenue cockpit dashboard' });
  await dragHandle.focus();
  await page.keyboard.press('Space');
  await expect(dragHandle).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(dragHandle).not.toHaveAttribute('aria-pressed', 'true');
  await expect(dragHandle).toBeFocused();

  await test.step('cancels a keyboard drag before the next browser task', async () => {
    const pressedBeforeEscape = await dragHandle.evaluate(async (handle) => {
      const dispatchKey = (target: EventTarget, key: string, code = key) =>
        target.dispatchEvent(
          new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true }),
        );

      dispatchKey(handle, ' ', 'Space');
      // Let React commit the drag state without yielding to the sensor's registration timer.
      await Promise.resolve();
      const pressed = handle.getAttribute('aria-pressed');
      handle.blur();
      dispatchKey(document.activeElement ?? document.body, 'Escape');
      return pressed;
    });
    expect(pressedBeforeEscape).toBe('true');
    await expect(dragHandle).not.toHaveAttribute('aria-pressed', 'true');
    await expect(dragHandle).toBeFocused();
  });

  await page.getByRole('button', { name: 'Open command palette' }).click();
  await expect(page.getByRole('combobox', { name: 'Search commands' })).toBeFocused();
  await expectNoViolations(page);
  await page.getByRole('combobox', { name: 'Search commands' }).fill('no matching command');
  await expect(page.getByRole('dialog').getByRole('status')).toHaveText('No commands found');
  await expectNoViolations(page);
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Calendar' }).click();
  await expectNoViolations(page);

  await page.getByRole('tab', { name: 'Table' }).click();
  const cell = page.getByTestId('grid-cell-rec-analytics-migration-title');
  await cell.dblclick();
  const editor = page.getByRole('textbox', { name: /Edit Initiative for/ });
  await expect(editor).toBeFocused();
  await expectNoViolations(page);
  await editor.fill('Updated initiative');
  await editor.press('Enter');
  const inspector = page.getByRole('complementary', { name: 'Sync inspector' });
  await expect(inspector.getByRole('button', { name: 'Sync', exact: true })).toBeEnabled();
  await expectNoViolations(page);
  await inspector.getByRole('button', { name: 'Conflict', exact: true }).click();
  await expect(inspector.getByRole('button', { name: 'Remote' })).toBeVisible();
  await expectNoViolations(page);
  await inspector.getByRole('button', { name: 'Remote' }).click();

  await page.goto(`${appPath}guide/`);
  await expect(
    page.getByRole('heading', { name: 'Enterprise Data Workbench User Guide' }),
  ).toBeVisible();
  await expectNoViolations(page);
});

test('supports grid entry, boundary navigation, header controls and edit focus', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'chromium-desktop', 'Exercises the desktop keyboard path.');
  await page.goto(appPath);
  const grid = page.getByRole('grid', { name: 'Workspace records' });
  await expect(grid).toBeVisible();
  await expect(grid.locator('[tabindex="0"]')).toHaveCount(1);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.keyboard.press('Tab');
  const skipLink = page.getByRole('link', { name: 'Skip to workbench' });
  await expect(skipLink).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Data-heavy workbench' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('tab', { name: 'Table' })).toBeFocused();
  const panels = await page
    .getByRole('tab')
    .evaluateAll((tabs) =>
      tabs.map(
        (tab) =>
          document
            .getElementById(tab.getAttribute('aria-controls') ?? '')
            ?.getAttribute('aria-labelledby') === tab.id,
      ),
    );
  expect(panels).toEqual([true, true, true]);
  await page.keyboard.press('Tab');
  const panel = page.getByRole('tabpanel', { name: 'Table' });
  await expect(panel).toBeFocused();
  await page.keyboard.press('Tab');
  const cell = page.getByTestId('grid-cell-rec-analytics-migration-title');
  await expect(cell).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(panel).toBeFocused();
  await page.keyboard.press('Tab');

  await page.keyboard.press('Control+Home');
  const rowHeader = grid.getByRole('columnheader', { name: 'Row selection' });
  await expect(rowHeader).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(rowHeader).toBeFocused();
  await page.keyboard.press('ArrowRight');
  const header = grid
    .getByRole('columnheader')
    .filter({ has: page.getByRole('button', { name: 'Sort by Initiative' }) });
  await expect(header).toBeFocused();
  await page.keyboard.press('Enter');
  const sort = grid.getByRole('button', { name: 'Sort by Initiative' });
  await expect(sort).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await expect(grid.getByRole('textbox')).toHaveCount(0);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(grid.getByRole('button', { name: 'Move Initiative right' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(grid.getByRole('button', { name: 'Move Initiative right' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(header).toBeFocused();

  const resizeHandle = header.locator('.resize-handle');
  await resizeHandle.scrollIntoViewIfNeeded();
  await resizeHandle.evaluate((handle) => {
    handle.addEventListener(
      'pointerdown',
      (event) => {
        handle.setAttribute('data-test-pointer-id', String((event as PointerEvent).pointerId));
      },
      { once: true },
    );
  });
  const bounds = await resizeHandle.boundingBox();
  if (!bounds) throw new Error('Resize handle is offscreen');
  const originalWidth = await header.evaluate((element) => element.style.width);
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 24, y);
  await expect
    .poll(() => header.evaluate((element) => element.style.width))
    .not.toBe(originalWidth);
  await resizeHandle.dispatchEvent('pointercancel', {
    pointerId: Number(await resizeHandle.getAttribute('data-test-pointer-id')),
  });
  await page.mouse.up();
  await expect.poll(() => header.evaluate((element) => element.style.width)).toBe(originalWidth);
  await page.getByRole('button', { name: 'Widen Initiative' }).click();
  await expect
    .poll(() => header.evaluate((element) => element.style.width))
    .toBe(`${Number.parseFloat(originalWidth) + 16}px`);

  await cell.focus();
  await page.keyboard.press('Enter');
  const editor = grid.getByRole('textbox', { name: /Edit Initiative for/ });
  await expect(editor).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(cell).toBeFocused();
  await page.keyboard.press('Enter');
  await editor.fill('Keyboard edit');
  await page.keyboard.press('Enter');
  await expect(cell).toBeFocused();
  await expect(cell).toHaveText(/Keyboard edit/);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Sync', exact: true })).toBeFocused();
});

test('contains palette focus, announces results and restores focus after commands', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'chromium-desktop', 'Exercises desktop modal keyboard behavior.');
  await page.goto(appPath);
  const cell = page.getByTestId('grid-cell-rec-analytics-migration-title');
  await cell.focus();
  await page.keyboard.press('Control+k');
  const dialog = page.getByRole('dialog', { name: 'Command palette' });
  const search = dialog.getByRole('combobox', { name: 'Search commands' });
  const close = dialog.getByRole('button', { name: 'Close' });
  await expect(search).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(close).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(search).toBeFocused();
  await cell.evaluate((element) => element.focus());
  await expect(search).toBeFocused();
  await search.fill('no matching command');
  await expect(dialog.getByRole('status')).toHaveText('No commands found');
  await expect(search).toHaveAttribute('aria-expanded', 'false');
  await expect(search).not.toHaveAttribute('aria-activedescendant');
  await search.press('ArrowDown');
  await search.press('Enter');
  await expect(dialog).toBeVisible();
  await search.press('Escape');
  await expect(cell).toBeFocused();

  await page.keyboard.press('Control+k');
  await search.fill('kanban');
  const option = dialog.getByRole('option', { name: 'Open kanban view' });
  await expect(option).toHaveAttribute('aria-selected', 'true');
  await expect(search).toHaveAttribute('aria-activedescendant', 'workspace-command-view-kanban');
  await search.press('Enter');
  await expect(page.getByRole('tab', { name: 'Kanban' })).toBeFocused();
  await expect(page.getByRole('tabpanel', { name: 'Kanban' })).toBeVisible();

  await page.getByRole('tabpanel', { name: 'Kanban' }).focus();
  await page.keyboard.press('Control+k');
  await search.fill('calendar');
  await search.press('Enter');
  await expect(page.getByRole('tab', { name: 'Calendar' })).toBeFocused();

  await page.keyboard.press('Control+k');
  await search.fill('table');
  await search.press('Enter');
  await expect(page.getByRole('tab', { name: 'Table' })).toBeFocused();
});

test('reflows at 320 pixels and offers all non-drag Kanban destinations', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(appPath);
  await expect(page.getByRole('grid')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  expect(await page.getByRole('grid').evaluate((grid) => grid.clientWidth)).toBeGreaterThan(320);
  await page.getByRole('tab', { name: 'Kanban' }).click();
  const title = 'Revenue cockpit dashboard';
  const inspectDestination = (column: string) =>
    page.getByRole('region', { name: `${column} column` });
  const select = page.getByRole('combobox', { name: `Destination for ${title}` });
  const move = page.getByRole('button', { name: `Move ${title}` });
  await expect(select.getByRole('option')).toHaveText([
    'Move to…',
    'Discovery',
    'Delivery',
    'Done',
  ]);
  for (const destination of ['Done', 'Discovery', 'Delivery', 'Review']) {
    await select.selectOption(destination);
    if (info.project.name === 'chromium-mobile') {
      await move.tap();
    } else {
      await move.click();
    }
    await expect(
      inspectDestination(destination).getByRole('combobox', { name: `Destination for ${title}` }),
    ).toBeFocused();
    await expect(
      page
        .getByRole('tabpanel')
        .getByRole('status')
        .filter({ hasText: `${title} moved to ${destination}.` }),
    ).toHaveCount(1);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole('button', { name: 'Open command palette' }).click();
  await expectNoViolations(page);
  await page.getByRole('button', { name: 'Close' }).click();
  await page.goto(`${appPath}guide/`);
  await expect(
    page.getByRole('heading', { name: 'Enterprise Data Workbench User Guide' }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
