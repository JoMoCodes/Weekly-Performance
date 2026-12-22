import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DB_FILE_NAME, DataSource, totalRows } from './dataSource';

const demoFolder = path.resolve(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  'packages',
  'fixtures',
  'performance',
);

// On a busy Windows build machine opening a database can take longer than the usual five
// seconds, so these tests get more time.
describe('data source', { timeout: 30_000 }, () => {
  let scratch: string;
  let source: DataSource;

  beforeEach(() => {
    scratch = mkdtempSync(path.join(tmpdir(), 'weekly-ds-test-'));
    source = new DataSource({
      dataFolder: path.join(scratch, 'data'),
      demoFolder,
      tempFolder: path.join(scratch, 'temp'),
    });
  });

  afterEach(() => {
    source.close();
    rmSync(scratch, { recursive: true, force: true });
  });

  it('opens the real database empty on a first run, with every table', () => {
    const info = source.open(false);
    expect(info.ok).toBe(true);
    expect(info.mode).toBe('real');
    expect(Object.keys(info.counts).length).toBeGreaterThanOrEqual(20);
    expect(totalRows(info.counts)).toBe(0);
    expect(existsSync(path.join(scratch, 'data', DB_FILE_NAME))).toBe(true);
  });

  it('opens a throwaway database in demo mode without touching the real one', () => {
    const info = source.open(true);
    expect(info.ok).toBe(true);
    expect(info.mode).toBe('demo');
    // It starts empty: the made-up weekly files are read into it afterwards.
    expect(totalRows(info.counts)).toBe(0);
    expect(existsSync(path.join(scratch, 'data', DB_FILE_NAME))).toBe(false);
  });

  it('cleans up the demo copy when it is switched off', () => {
    source.open(true);
    const temp = path.join(scratch, 'temp');
    expect(readdirSync(temp).length).toBe(1);
    source.open(false);
    expect(readdirSync(temp)).toEqual([]);
    expect(source.getInfo().mode).toBe('real');
  });

  it('says why when the demo files are missing', () => {
    const broken = new DataSource({
      dataFolder: path.join(scratch, 'data'),
      demoFolder: path.join(scratch, 'nope'),
      tempFolder: path.join(scratch, 'temp'),
    });
    const info = broken.open(true);
    expect(info).toEqual({ mode: 'demo', ok: false, reason: 'fixture-missing', counts: {} });
  });
});
