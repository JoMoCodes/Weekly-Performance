// Bringing over the old Weekly Performance App's data, on the stand-in bridge: the question on a first run (the only
// time it is offered: there is no button for it in Settings any more), the three answers, the
// counts in words and the plain-words problems. The real file reading is proved in
// src/main/performance.test.ts and in the Electron smoke check.

import { expect, test, type Page } from '@playwright/test';
import { callsTo, installFakeBridge } from './support/fakeBridge';

const dialog = (page: Page) => page.locator('dialog[data-dialog="perf-old-data"]');

/** Makes the stand-in say the old app's file is in its usual place, from the first look. */
async function oldFileFound(page: Page) {
  await page.addInitScript(() => {
    window.__fake!.hooks['performance:old-data-find'] = () => ({
      ok: true,
      value: { found: true, empty: true, demo: false },
    });
  });
}

test.beforeEach(async ({ page }) => {
  await installFakeBridge(page);
  await page.addInitScript(() => localStorage.setItem('weekly.page', 'home'));
});

test('asks on a first run, and Yes shows the counts in words', async ({ page }) => {
  await oldFileFound(page);
  await page.goto('/');
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page)).toContainText('We found your weekly performance data. Bring it over?');
  await page.evaluate(() => {
    window.__fake!.hooks['performance:old-data-run'] = () => ({
      ok: true,
      value: {
        status: 'imported',
        counts: [
          { table: 'associates', imported: 76 },
          { table: 'perf_weekly_scorecards', imported: 650 },
          { table: 'perf_safety_events', imported: 41 },
        ],
      },
    });
  });
  await dialog(page).getByRole('button', { name: 'Yes' }).click();
  await expect(page.getByTestId('old-data-summary')).toHaveText(
    'Brought over 76 drivers, 650 weekly scorecards and 41 safety events.',
  );
  expect(await callsTo(page, 'performance:old-data-run')).toEqual([{ from: 'usual' }]);
  await dialog(page).getByRole('button', { name: 'Got it' }).click();
  await expect(dialog(page)).toHaveCount(0);
  // Answered: the question is not asked again.
  expect(await callsTo(page, 'settings:set')).toContainEqual({ perfOldDataAsked: true });
});

test('Not now closes it and remembers the answer; Settings has no button to ask again', async ({
  page,
}) => {
  await oldFileFound(page);
  await page.goto('/');
  await dialog(page).getByRole('button', { name: 'Not now' }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await callsTo(page, 'performance:old-data-run')).toEqual([]);
  expect(await callsTo(page, 'settings:set')).toContainEqual({ perfOldDataAsked: true });

  await page.locator('[data-nav="settings"]').click();
  await expect(page.locator('[data-page="settings"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bring over data from the old app' })).toHaveCount(
    0,
  );
  await expect(page.locator('[data-setting="old-data"]')).toHaveCount(0);
});

test('Choose a different file picks first, then brings that file over', async ({ page }) => {
  await oldFileFound(page);
  await page.goto('/');
  await page.evaluate(() => {
    window.__fake!.hooks['performance:old-data-pick'] = () => ({
      ok: true,
      value: { chosen: true },
    });
    window.__fake!.hooks['performance:old-data-run'] = () => ({
      ok: true,
      value: { status: 'imported', counts: [{ table: 'associates', imported: 1 }] },
    });
  });
  await dialog(page).getByRole('button', { name: 'Choose a different file' }).click();
  await expect(page.getByTestId('old-data-summary')).toHaveText('Brought over 1 driver.');
  expect(await callsTo(page, 'performance:old-data-run')).toEqual([{ from: 'chosen' }]);
});

test('says why in plain words when the file cannot be read', async ({ page }) => {
  await oldFileFound(page);
  await page.goto('/');
  await page.evaluate(() => {
    window.__fake!.hooks['performance:old-data-run'] = () => ({
      ok: false,
      reason: 'refused',
      message: "That file could not be read as the old app's data.",
    });
  });
  await dialog(page).getByRole('button', { name: 'Yes' }).click();
  await expect(dialog(page).getByRole('alert')).toHaveText(
    "That file could not be read as the old app's data.",
  );
});

test('says so in words when the app already has weekly performance data', async ({ page }) => {
  await oldFileFound(page);
  await page.goto('/');
  await page.evaluate(() => {
    window.__fake!.hooks['performance:old-data-run'] = () => ({
      ok: true,
      value: { status: 'skipped', counts: [] },
    });
  });
  await dialog(page).getByRole('button', { name: 'Yes' }).click();
  await expect(dialog(page)).toContainText('already has weekly performance data');
  await expect(dialog(page)).toContainText('Your data was not changed');
});

test('is not asked when the old file is not found', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-shell][data-ready="true"]')).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  expect(await callsTo(page, 'performance:old-data-find')).toHaveLength(1);
});
