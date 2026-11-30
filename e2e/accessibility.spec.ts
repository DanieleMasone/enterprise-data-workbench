import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const appPath = process.env.VITE_BASE_PATH ?? '/enterprise-data-workbench/';

async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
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
  await expect(page.getByRole('textbox', { name: 'Search commands' })).toBeFocused();
  await expectNoViolations(page);

  await page.goto(`${appPath}guide/`);
  await expect(
    page.getByRole('heading', { name: 'Enterprise Data Workbench User Guide' }),
  ).toBeVisible();
  await expectNoViolations(page);
});
