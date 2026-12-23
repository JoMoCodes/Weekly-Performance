// The shared way a page gets its data and runs actions (docs/PAGE-PATTERN.md), driven in a plain
// browser with the stand-in bridge. The worked example is the Associates page.
// The real thing is covered by the Electron smoke check.

import { expect, test, type Page } from '@playwright/test';
import { callsTo, emit, installFakeBridge, onCall } from './support/fakeBridge';
import { manyAssociates } from './support/manyAssociates';
import { openPage } from './support/pageData';

const metric = (page: Page) => page.getByTestId('associates-metric');
const problem = (page: Page) => page.locator('[data-page="associates"] [role="alert"]');

const open = (page: Page, rows: number) =>
  openPage(page, 'associates', { snapshot: manyAssociates(rows) });

async function clear(page: Page) {
  await page.getByTestId('clear-associates').click();
  await page.getByRole('button', { name: 'Yes, clear' }).click();
}

test('a page reads the snapshot and shows what it holds', async ({ page }) => {
  await open(page, 12);
  await expect(metric(page)).toHaveText('12 associates  -  12 active');
  expect((await callsTo(page, 'state:snapshot')).length).toBeGreaterThanOrEqual(1);
});

test('a command runs, and the page follows when the app says the data changed', async ({
  page,
}) => {
  await open(page, 12);
  // The stand-in does what the app does: change the data, then say so.
  await onCall(
    page,
    'associates:clear',
    `() => {
      window.__change({ associates: [], counts: { associates: 0, activeAssociates: 0 } });
      return { ok: true, value: null };
    }`,
  );
  await clear(page);
  await expect(metric(page)).toHaveText('0 associates');
  expect(await callsTo(page, 'associates:clear')).toHaveLength(1);
  // The page asked again; it did not guess the new numbers.
  expect((await callsTo(page, 'state:snapshot')).length).toBeGreaterThanOrEqual(2);
});

test('a change announced from outside refreshes every page that is looking', async ({ page }) => {
  await open(page, 7);
  await expect(metric(page)).toContainText('7 associates');
  await page.evaluate(() => {
    const snapshot = window.__fake!.snapshot as { associates: unknown[] };
    snapshot.associates = snapshot.associates.slice(0, 3);
  });
  await emit(page, 'state:changed', { revision: 5 });
  await expect(metric(page)).toContainText('3 associates');
});

test('a failed command shows plain words, never a code', async ({ page }) => {
  await open(page, 2);
  await onCall(page, 'associates:clear', `() => ({ ok: false, reason: 'failed' })`);
  await clear(page);
  await expect(problem(page)).toContainText('Something went wrong');
  await expect(problem(page)).not.toContainText('failed');
});

test('the app’s own words are shown when it refuses, and a missing database is explained', async ({
  page,
}) => {
  await open(page, 2);
  await onCall(
    page,
    'associates:clear',
    `() => ({ ok: false, reason: 'refused', message: 'That cannot be done right now.' })`,
  );
  await clear(page);
  await expect(problem(page)).toContainText('That cannot be done right now.');

  await onCall(page, 'state:snapshot', `() => ({ ok: false, reason: 'no-data' })`);
  await emit(page, 'state:changed', { revision: 9 });
  await expect(page.getByTestId('associates-load-problem')).toContainText(
    'saved data could not be opened',
  );
});

test('outside the app there is no bridge, and pages say so instead of breaking', async ({
  page,
}) => {
  await page.addInitScript(() => window.localStorage.setItem('weekly.page', 'associates'));
  await page.goto('/');
  await expect(page.getByTestId('associates-load-problem')).toContainText(
    'only works inside the Weekly Performance app',
  );
});

test('a remembered Performance page opens Scorecards, on the tab that was the Drivers tab', async ({
  page,
}) => {
  await installFakeBridge(page, { settings: { demoMode: false } });
  await page.addInitScript(() => {
    window.localStorage.setItem('weekly.page', 'performance');
    window.localStorage.setItem('weekly.performance-tab', 'drivers');
  });
  await page.goto('/');
  await expect(page.locator('[data-nav="scorecards"]')).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('[data-page="scorecards"] h1')).toHaveText('Scorecards');
  await expect(page.getByRole('tab')).toHaveText(['Performance', 'Reports', 'Imports']);
  await expect(page.getByTestId('scorecards-tab-performance')).toHaveAttribute(
    'aria-selected',
    'true',
  );
});
