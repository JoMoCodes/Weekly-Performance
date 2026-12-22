// Dropping a file on the page that takes it, the shortcut keys that work from every page, and
// the questions asked before something is taken away. On the stand-in bridge: a dropped file is
// made up in the page, and the stand-in answers `files:dropped` as the app would. The checks the
// app makes on a dropped file are proved in src/main/fileDrop.test.ts and stateHost.test.ts, and
// a real file is dropped in the Electron smoke check.

import { expect, test, type Locator, type Page } from '@playwright/test';
import { callsTo, installFakeBridge, onCall } from './support/fakeBridge';
import { BARRETT, CARMEN, associate, commandChanges, openPage } from './support/pageData';

/** The stand-in takes every dropped file, as the app does with one of the right kind. */
async function takesDrops(page: Page) {
  await onCall(
    page,
    'files:dropped',
    `(input) => ({ ok: true, value: { token: 'dropped-1/' + input.file.name } })`,
  );
}

/** Drags a made-up file over a place and lets go, the way a file from the computer arrives. */
async function dropFile(page: Page, target: Locator, name: string, letGo = true) {
  const data = await page.evaluateHandle((fileName) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['made-up'], fileName));
    return transfer;
  }, name);
  await target.dispatchEvent('dragenter', { dataTransfer: data });
  await target.dispatchEvent('dragover', { dataTransfer: data });
  if (letGo) await target.dispatchEvent('drop', { dataTransfer: data });
}

const zone = (page: Page, kind: string) => page.locator(`[data-drop-kind="${kind}"]`);
const highlight = (page: Page) => page.getByTestId('drop-highlight');

// ------------------------------------------------------------------ dropping a file

test('a file dropped where nothing takes one does nothing', async ({ page }) => {
  await openPage(page, 'settings');
  await takesDrops(page);
  await expect(page.locator('[data-drop-kind]')).toHaveCount(0);
  const stopped = await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['made-up'], 'AssociateData.csv'));
    const results: boolean[] = [];
    for (const type of ['dragover', 'drop']) {
      const event = new DragEvent(type, {
        bubbles: true,
        cancelable: true,
        dataTransfer: transfer,
      });
      document.querySelector('[data-page="settings"]')!.dispatchEvent(event);
      results.push(event.defaultPrevented);
    }
    return results;
  });
  // The window's own "open the file" is stopped, so the app stays where it is.
  expect(stopped).toEqual([true, true]);
  await expect(page.locator('[data-page="settings"]')).toBeVisible();
  expect(await callsTo(page, 'files:dropped')).toEqual([]);
});

test('a dropped file of the wrong kind is refused in plain words, and nothing comes in', async ({
  page,
}) => {
  await openPage(page, 'associates');
  await onCall(
    page,
    'files:dropped',
    `() => ({ ok: false, reason: 'refused', message: "That file doesn't look like an associate export. It should end in .csv." })`,
  );
  await dropFile(page, zone(page, 'associates'), 'report.pdf');
  await expect(page.locator('[data-page="associates"] [role="alert"]')).toContainText(
    "That file doesn't look like an associate export. It should end in .csv.",
  );
  await expect(page.getByTestId('associates-status')).toHaveText('Import failed.');
  expect(await callsTo(page, 'files:import')).toEqual([]);
});

test('Associates takes the associate export on its tab (asking before updating) and the tenure file on Lifetime Routes', async ({
  page,
}) => {
  await openPage(page, 'associates', {
    snapshot: {
      associates: [associate(CARMEN), associate(BARRETT)] as never,
      counts: { associates: 2, activeAssociates: 2 },
    },
  });
  await takesDrops(page);
  await onCall(
    page,
    'files:import',
    `(input) => ({ ok: true, value: { kind: input.kind, rows: 2 } })`,
  );

  await dropFile(page, zone(page, 'associates'), 'AssociateData.csv', false);
  await expect(highlight(page)).toHaveText('Drop the associate export here');
  await zone(page, 'associates').dispatchEvent('dragleave');
  await dropFile(page, zone(page, 'associates'), 'AssociateData.csv');
  const ask = page.locator('dialog[data-dialog="confirm"]');
  await expect(ask).toContainText('updated from the file you dropped');
  await ask.getByRole('button', { name: 'Yes, update it' }).click();
  await expect
    .poll(() => callsTo(page, 'files:import'))
    .toEqual([{ kind: 'associates', path: 'dropped-1/AssociateData.csv' }]);

  await page.getByTestId('associates-tab-lifetime-routes').click();
  await dropFile(page, zone(page, 'tenure'), 'Tenured_Workforce.csv', false);
  await expect(highlight(page)).toHaveText('Drop the Tenured Workforce file here');
  await zone(page, 'tenure').dispatchEvent('dragleave');
  await dropFile(page, zone(page, 'tenure'), 'Tenured_Workforce.csv');
  await expect.poll(() => callsTo(page, 'files:import')).toHaveLength(2);
  expect((await callsTo(page, 'files:import'))[1]).toEqual({
    kind: 'tenure',
    path: 'dropped-1/Tenured_Workforce.csv',
  });
  expect(await callsTo(page, 'files:dropped')).toEqual([
    { page: 'associates', kind: 'associates', file: 'AssociateData.csv' },
    { page: 'associates', kind: 'tenure', file: 'Tenured_Workforce.csv' },
  ]);
});

// ------------------------------------------------------------------ shortcut keys

test('Ctrl+I works from any page: it opens Associates and runs Import Associates', async ({
  page,
}) => {
  await installFakeBridge(page, {
    snapshot: {
      associates: [associate(CARMEN), associate(BARRETT)] as never,
      counts: { associates: 2, activeAssociates: 2 },
    },
  });
  await page.addInitScript(() => window.localStorage.setItem('weekly.page', 'home'));
  await page.goto('/');
  await expect(page.locator('[data-page="home"]')).toBeVisible();
  await page.locator('body').press('Control+i');
  await expect(page.locator('[data-page="associates"]')).toBeVisible();
  await expect(page.getByTestId('associates-tab-associates')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const ask = page.locator('dialog[data-dialog="confirm"]');
  await expect(ask).toContainText('Update the associate list?');
  // Pressing a shortcut while a question is open changes nothing.
  await page.keyboard.press('Control+i');
  await expect(page.locator('[data-page="associates"]')).toBeVisible();
  await ask.getByRole('button', { name: 'No, keep the list' }).click();
  expect(await callsTo(page, 'files:pick')).toEqual([]);

  // From the Lifetime Routes tab, it goes back to the Associates tab.
  await page.getByTestId('associates-tab-lifetime-routes').click();
  await page.locator('body').press('Control+i');
  await expect(page.getByTestId('associates-tab-associates')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(ask).toContainText('Update the associate list?');
});

test('How to use lists the shortcuts', async ({ page }) => {
  await openPage(page, 'how-to-use');
  const list = page.getByTestId('help-shortcuts');
  await expect(list).toContainText('Ctrl+I brings in the driver list, from any page.');
});

test('Clear Lifetime Routes asks first, starting on No, and keeps the associate list', async ({
  page,
}) => {
  await openPage(page, 'associates', {
    snapshot: {
      associates: [associate(CARMEN, { associate: { tenure: 40 } })] as never,
      counts: { associates: 1, activeAssociates: 1 },
      tenure: {
        records: 167,
        sourceFile: 'C:\\Downloads\\Tenured_Workforce_DA_1756900000.csv',
        importedAt: null,
        associatesWithCount: 1,
        weekLabel: 'Week 36, 2026',
      },
    },
  });
  await page.getByTestId('associates-tab-lifetime-routes').click();
  await page.getByTestId('clear-tenure').click();
  const ask = page.locator('dialog[data-dialog="confirm"]');
  await expect(ask).toContainText('Clear Lifetime Routes?');
  await expect(ask).toContainText('Remove the lifetime route counts of all 167 drivers?');
  await expect(ask).toContainText('The associate list is kept.');
  await expect(ask.getByRole('button', { name: 'No, keep them' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(ask).toHaveCount(0);
  expect(await callsTo(page, 'associates:clear-tenure')).toEqual([]);

  await commandChanges(page, 'associates:clear-tenure', {
    tenure: {
      records: 0,
      sourceFile: '',
      importedAt: null,
      associatesWithCount: 0,
      weekLabel: '',
    },
  });
  await page.getByTestId('clear-tenure').click();
  await page
    .locator('dialog[data-dialog="confirm"]')
    .getByRole('button', { name: 'Yes, clear' })
    .click();
  expect(await callsTo(page, 'associates:clear-tenure')).toHaveLength(1);
  await expect(page.getByTestId('associates-status')).toHaveText('Lifetime routes cleared.');
  await expect(page.getByTestId('tenure-sub')).toHaveText(
    'No Tenured Workforce file has been imported yet.',
  );

  await page.getByTestId('clear-tenure').click();
  await expect(page.getByTestId('associates-status')).toHaveText(
    'Nothing to clear - no lifetime routes kept.',
  );
});
