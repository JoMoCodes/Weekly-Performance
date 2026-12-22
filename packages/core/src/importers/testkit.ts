// Helpers for the importer tests: build a small made-up file in a temporary folder, run an
// importer on it, and boil the result down to plain data. Not part of the public API.

import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importAssociateData } from './associates';
import { importTenureExport } from './tenure';

/** Where the made-up files live: packages/fixtures/<folder>/<file>. */
export function fixturePath(folder: string, file: string): string {
  return fileURLToPath(new URL(`../../../fixtures/${folder}/${file}`, import.meta.url));
}

export interface Scenario {
  name: string;
  /** Which importer: associates or tenure. */
  importer: 'associates' | 'tenure';
  /** The file name to give the made-up file. */
  file: string;
  /** CSV content, written as UTF-8 (or latin-1 when `latin1` is set). */
  text?: string;
  latin1?: boolean;
}

/** Write the scenario's file into a fresh temporary folder, run `use` on its path, then clean up. */
export async function withScenarioFile<T>(
  scenario: Pick<Scenario, 'file' | 'text' | 'latin1'>,
  use: (path: string) => Promise<T>,
): Promise<T> {
  const folder = await mkdtemp(join(tmpdir(), 'weekly-test-'));
  try {
    const path = join(folder, scenario.file);
    await writeFile(path, Buffer.from(scenario.text ?? '', scenario.latin1 ? 'latin1' : 'utf8'));
    return await use(path);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

function plain(row: object): Record<string, unknown> {
  return { ...row } as Record<string, unknown>;
}

async function runImporter(scenario: Scenario, path: string): Promise<Record<string, unknown>> {
  if (scenario.importer === 'associates') {
    const book = await importAssociateData(path);
    return { rows: book.rows.map(plain) };
  }
  const book = await importTenureExport(path);
  return { records: [...book.records.entries()].map(([id, record]) => [id, { ...record }]) };
}

/** Run a scenario and return its result as plain data, or `{ error: message }` if the importer refused. */
export async function runScenario(scenario: Scenario): Promise<Record<string, unknown>> {
  return withScenarioFile(scenario, async (path) => {
    try {
      return await runImporter(scenario, path);
    } catch (error) {
      // Only the importers' own refusals are results; anything else is a bug and should surface.
      if (error instanceof Error && error.name.endsWith('ImportError')) {
        return { error: error.message };
      }
      throw error;
    }
  });
}

/** Sample rows from a fixture: [position in the file, the row]. */
export type Sample = Array<[number, Record<string, unknown>]>;
