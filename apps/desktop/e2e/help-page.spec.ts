// The How to use page, on the stand-in bridge: the jump-to buttons, the folded-up problems, the
// pictures, and "Ask a question", which opens the help forum through the one allowed channel.

import { expect, test } from '@playwright/test';
import { callsTo, installFakeBridge, onCall } from './support/fakeBridge';

const FORUM = 'https://github.com/JoMoCodes/Weekly-Performance/discussions';

test.beforeEach(async ({ page }) => {
  await installFakeBridge(page);
  await page.addInitScript(() => localStorage.setItem('weekly.page', 'how-to-use'));
  await page.goto('/');
  await expect(page.locator('[data-page="how-to-use"]')).toBeVisible();
  // The pictures load as they come into view. Wait for them, so the page does not grow under a
  // scroll.
  await page.evaluate(async () => {
    const images = Array.from(document.images);
    for (const img of images) img.loading = 'eager';
    await Promise.all(
      images.map((img) =>
        img.complete
          ? null
          : new Promise<void>((done) => {
              img.onload = () => done();
              img.onerror = () => done();
            }),
      ),
    );
  });
});

test('has a jump-to button for every part, and each one scrolls to its part', async ({ page }) => {
  const parts = ['see', 'weekly', 'colors', 'keys', 'problems', 'guides', 'stuck'];
  await expect(page.locator('[data-jump]')).toHaveCount(parts.length);
  for (const id of ['stuck', 'colors', 'problems']) {
    await page.click(`[data-jump="${id}"]`);
    await expect(page.locator(`#help-${id}`)).toBeInViewport();
  }
});

test('the problems are folded up and open one at a time', async ({ page }) => {
  const problems = page.getByTestId('help-problems').locator('details');
  for (const id of ['file-will-not-open', 'id-expiry', 'perf-missing', 'perf-email', 'practise']) {
    await expect(page.locator(`details[data-problem="${id}"]`)).toHaveCount(1);
  }
  expect(await problems.count()).toBeGreaterThanOrEqual(5);
  const email = page.locator('details[data-problem="perf-email"]');
  await expect(email).not.toHaveAttribute('open', '');
  await email.locator('summary').click();
  await expect(email).toHaveAttribute('open', '');
  await expect(email).toContainText('The app password is a special Gmail password');
  await email.locator('summary').click();
  await expect(email).not.toHaveAttribute('open', '');
});

test('the weekly part walks through the routine and lists all nine weekly exports', async ({
  page,
}) => {
  const weekly = page.locator('#help-weekly');
  await expect(weekly.locator('h2')).toHaveText('Weekly performance');
  for (const words of ['Sync now', 'Dashboard', 'Email selected', 'App password', 'check file'])
    await expect(weekly).toContainText(words);
  await expect(weekly.locator('[data-export]')).toHaveCount(9);
  await expect(weekly.locator('[data-export="safety"]')).toContainText('safety dashboard export');
  await expect(weekly.locator('figure.help-shot')).toHaveCount(4);
  await weekly.getByRole('button', { name: 'Scorecards' }).first().click();
  await expect(page.locator('[data-page="scorecards"]')).toBeVisible();
});

test('a link inside a problem opens that page', async ({ page }) => {
  const expiry = page.locator('details[data-problem="id-expiry"]');
  await expiry.locator('summary').click();
  await expiry.getByRole('button', { name: 'Associates' }).click();
  await expect(page.locator('[data-page="associates"]')).toBeVisible();
});

test('the colours part says what each colour means', async ({ page }) => {
  const colours = page.locator('#help-colors');
  await expect(colours).toContainText('amber when it runs out within 45 days');
  await expect(colours).toContainText('Demo mode is on');
});

test('the pictures are in place and load', async ({ page }) => {
  const pictures = page.locator('[data-page="how-to-use"] figure.help-shot img');
  expect(await pictures.count()).toBeGreaterThanOrEqual(2);
  for (const img of await pictures.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    await expect(img).toHaveAttribute('alt', /.+/);
  }
});

test('Ask a question warns about the public forum, then opens it', async ({ page }) => {
  await expect(page.getByTestId('forum-warning')).toContainText(
    'Anyone on the internet can read the forum',
  );
  await expect(page.getByTestId('forum-warning')).toContainText('Never post a driver list');
  await page.getByTestId('ask-a-question').click();
  expect(await callsTo(page, 'app:open-link')).toEqual([FORUM]);
  await expect(page.getByTestId('ask-problem')).toHaveCount(0);
});

test('says so in plain words when the forum does not open', async ({ page }) => {
  await onCall(
    page,
    'app:open-link',
    `() => ({ ok: false, reason: 'refused', message: 'The web page could not be opened. Check the computer is online, then try again.' })`,
  );
  await page.getByTestId('ask-a-question').click();
  await expect(page.getByTestId('ask-problem')).toContainText('could not be opened');
});

test('Help > Ask a question brings you to the forum part of this page', async ({ page }) => {
  await page.click('[data-nav="home"]');
  await page.getByTestId('help-menu').click();
  await page.getByTestId('help-ask').click();
  await expect(page.locator('#help-stuck')).toBeInViewport();
  // It does not open the forum by itself: the warning comes first.
  expect(await callsTo(page, 'app:open-link')).toEqual([]);
});
