// Reading files off disk for the importers.
// Pure Node - no Electron, no browser.

import { copyFile, mkdtemp, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, normalize } from 'node:path';

/** What a cell of a .csv file holds: text, or nothing where the row ran short. */
export type CellValue = string | null;

/** The path as Python's `str(Path(text))` writes it: tidied, never made absolute. */
export function pathText(path: string): string {
  const tidy = normalize(path);
  return tidy.length > 1 ? tidy.replace(/[\\/]+$/, '') : tidy;
}

export function fileExists(path: string): boolean {
  return existsSync(path);
}

export function fileName(path: string): string {
  return basename(path);
}

const LOCKED_CODES = new Set(['EACCES', 'EPERM', 'EBUSY']);

/**
 * Read a file, tolerating one that Excel or OneDrive has locked by reading a
 * temporary copy instead.
 */
export async function readFileTolerant(path: string): Promise<Buffer> {
  try {
    return await readFile(path);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === undefined || !LOCKED_CODES.has(code)) throw error;
  }
  const folder = await mkdtemp(join(tmpdir(), 'weekly-performance-'));
  try {
    const copy = join(folder, basename(path));
    await copyFile(path, copy);
    return await readFile(copy);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
