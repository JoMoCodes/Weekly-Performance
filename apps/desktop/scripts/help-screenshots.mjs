// `npm run help-shots -w @weekly/desktop`: takes the pictures the help uses, of the real app in
// demo mode, so they only ever show the made-up drivers from packages/fixtures.
//
// It builds the app, starts it with a throwaway data folder, turns on demo mode, and saves one
// picture per place the help needs into src/renderer/help/ (1200 pixels wide, PNG): the
// Scorecards page (Performance, Imports, Reports), Associates and the Dashboard, with the
// made-up weekly data. Keep each picture under 300 kB (they come out at about 120 to 230 kB).
//
// In this container: ELECTRON_DISABLE_SANDBOX=1 xvfb-run -a npm run help-shots -w @weekly/desktop
// Options: --no-build   use what is already in dist/

/* global window, document -- runs inside the app page */

import { _electron as electron } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'src', 'renderer', 'help');
const WIDTH = 1200;
const HEIGHT = 760;

if (!process.argv.includes('--no-build')) {
  const build = spawnSync('npm run build', { cwd: root, stdio: 'inherit', shell: true });
  if (build.status !== 0) process.exit(1);
}

const dataDir = mkdtempSync(join(tmpdir(), 'weekly-shots-'));
const version = JSON.parse(
  spawnSync('node', ['-p', 'JSON.stringify(require("./package.json").version)'], {
    cwd: root,
    encoding: 'utf8',
  }).stdout,
);
writeFileSync(
  join(dataDir, 'settings.json'),
  JSON.stringify({ lastSeenVersion: version, autoTours: false, theme: 'dark' }),
);

const args = ['.'];
if (process.env.ELECTRON_DISABLE_SANDBOX) args.push('--no-sandbox');
const app = await electron.launch({
  args,
  cwd: root,
  env: { ...process.env, WEEKLY_USER_DATA_DIR: dataDir },
});

try {
  const page = await app.firstWindow();
  await page.waitForSelector('[data-shell][data-ready="true"]', { timeout: 30_000 });
  await app.evaluate(
    ({ BrowserWindow }, size) => {
      const win = BrowserWindow.getAllWindows()[0];
      win.unmaximize();
      win.setContentSize(size.width, size.height);
    },
    { width: WIDTH, height: HEIGHT },
  );
  await page.waitForTimeout(300);

  const goTo = async (id) => {
    await page.click(`[data-nav="${id}"]`);
    await page.waitForSelector(`[data-page="${id}"]`, { timeout: 5_000 });
    await page.waitForTimeout(400);
  };
  const shot = async (name, clip) => {
    await page.screenshot({ path: join(out, `shot-${name}.png`), clip });
    console.log(`took ${name}`);
  };

  // Made-up data only, from here on. The switch is at the top of How to use.
  await goTo('how-to-use');
  await page.getByLabel('Show made-up drivers').check();
  await page.waitForSelector('[data-testid="demo-banner"]', { timeout: 10_000 });

  // The made-up weekly data. The main process loads it shortly after demo mode opens, so wait
  // for the Scorecards page's rows before each picture. (The picture keeps its old file name,
  // perf-drivers, so the help pages need no change.)
  await page.evaluate(() => window.localStorage.setItem('weekly.scorecards-tab', 'performance'));
  await goTo('scorecards');
  await page.waitForSelector('[data-page="scorecards"] [role="rowgroup"] [role="row"]', {
    timeout: 60_000,
  });
  await page.waitForTimeout(600);
  await shot('perf-drivers');

  await goTo('associates');
  await page.waitForTimeout(400);
  await shot('associates');
  await goTo('scorecards');

  await page.click('[data-testid="scorecards-tab-imports"]');
  await page.waitForSelector('[data-testid="perf-card-scorecards"]', { timeout: 10_000 });
  await page.waitForTimeout(600);
  await shot('perf-imports');

  await page.click('[data-testid="scorecards-tab-reports"]');
  await page.waitForSelector('[data-testid="perf-preview-name"]', { timeout: 20_000 });
  // The help shows this tab for its colours and preview, which sit below the Thresholds table.
  await page.evaluate(() => {
    document.getElementById('perf-colours-title')?.closest('section')?.scrollIntoView();
  });
  await page.waitForTimeout(1500);
  await shot('perf-reports');

  await goTo('dashboard');
  await page.waitForSelector('[data-testid="dashboard-body"]', { timeout: 30_000 });
  await page.waitForTimeout(1000);
  await shot('dashboard');
} finally {
  await app.close();
  rmSync(dataDir, { recursive: true, force: true });
}
