import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DROP_KINDS, FILE_KINDS } from '../shared/channels/files';
import { MAX_DROP_BYTES, checkDroppedFile, rememberDrop, type DroppedFiles } from './fileDrop';

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'weekly-drop-test-'));
});

afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

function file(name: string, body = 'x'): string {
  const where = path.join(folder, name);
  writeFileSync(where, body);
  return where;
}

describe('checking a dropped file', () => {
  it('takes a file of the right kind on a page that takes that kind', () => {
    expect(checkDroppedFile('associates', 'associates', file('list.csv'))).toEqual({ ok: true });
    expect(checkDroppedFile('associates', 'associates', file('list2.CSV'))).toEqual({ ok: true });
    expect(checkDroppedFile('associates', 'tenure', file('tenure.csv'))).toEqual({ ok: true });
  });

  it('refuses a kind the page does not take, without words (only another page would ask)', () => {
    expect(checkDroppedFile('associates', 'photos' as never, file('list.csv'))).toEqual({
      ok: false,
      reason: 'not-allowed',
    });
    // Every kind has a page.
    const taken = [...new Set(Object.values(DROP_KINDS).flat())].sort();
    expect(taken).toEqual([...FILE_KINDS].sort());
  });

  it('says in plain words when the ending is wrong', () => {
    expect(checkDroppedFile('associates', 'associates', file('list.xlsx'))).toEqual({
      ok: false,
      reason: 'refused',
      message: "That file doesn't look like an associate export. It should end in .csv.",
    });
    expect(checkDroppedFile('associates', 'tenure', file('notes'))).toMatchObject({
      reason: 'refused',
      message: "That file doesn't look like a Tenured Workforce file. It should end in .csv.",
    });
  });

  it('refuses a missing file, a folder, an empty or relative place, and a file too big', () => {
    expect(
      checkDroppedFile('associates', 'associates', path.join(folder, 'gone.csv')),
    ).toMatchObject({
      reason: 'refused',
      message: 'That file could not be found. It may have been moved or deleted.',
    });
    const asFolder = path.join(folder, 'inner.csv');
    mkdirSync(asFolder);
    expect(checkDroppedFile('associates', 'associates', asFolder)).toMatchObject({
      reason: 'refused',
      message: 'That is not a file. Drop one file at a time.',
    });
    for (const where of ['', 'list.csv']) {
      expect(checkDroppedFile('associates', 'associates', where)).toMatchObject({
        reason: 'refused',
        message:
          'That file could not be read from where it was dropped. Use the Import button instead.',
      });
    }
    const huge = () => ({ isFile: () => true, size: MAX_DROP_BYTES + 1 });
    expect(checkDroppedFile('associates', 'associates', file('big.csv'), huge)).toMatchObject({
      reason: 'refused',
      message: 'That file is too big to be an associate export.',
    });
    const exact = () => ({ isFile: () => true, size: MAX_DROP_BYTES });
    expect(checkDroppedFile('associates', 'associates', file('ok.csv'), exact)).toEqual({
      ok: true,
    });
  });

  it('never repeats the place or the file name in its words', () => {
    const sheet = file('Private Name.xlsx');
    const check = checkDroppedFile('associates', 'associates', sheet);
    expect(check.ok).toBe(false);
    expect(JSON.stringify(check)).not.toContain('Private');
    expect(JSON.stringify(check)).not.toContain(folder);
  });
});

describe('remembering a dropped file', () => {
  it('gives a token that ends in the name only, and forgets the oldest after twenty', () => {
    const dropped: DroppedFiles = new Map();
    const first = rememberDrop(dropped, 'associates', path.join(folder, 'one.csv'));
    expect(first).toMatch(/^dropped-[0-9a-f-]{36}\/one\.csv$/);
    expect(first).not.toContain(folder);
    expect(dropped.get(first)).toEqual({ kind: 'associates', path: path.join(folder, 'one.csv') });
    for (let n = 0; n < 20; n += 1) rememberDrop(dropped, 'tenure', path.join(folder, `${n}.csv`));
    expect(dropped.size).toBe(20);
    expect(dropped.has(first)).toBe(false);
  });
});
