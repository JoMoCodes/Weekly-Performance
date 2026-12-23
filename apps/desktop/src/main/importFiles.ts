// Reads one file with the matching core reader and feeds the result to the driver list.
// The readers' refusal texts were written for the person using the app, so they are passed on as
// they are.

import { basename } from 'node:path';
import {
  currentCount,
  newestWeek,
  tenureCount,
  weekLabel,
  type AppState,
  type TenureBook,
} from '@weekly/core';
import {
  AssociateImportError,
  TenureImportError,
  importAssociateData,
  importTenureExport,
} from '@weekly/core/importers';
import type { FileKind, ImportSummary, TenureImportResult } from '../shared/channels/files';
import { ChannelRefusal } from './channels';

const READER_ERRORS = [AssociateImportError, TenureImportError];

/**
 * A Tenured Workforce file, folded into the kept counts. The kept counts are the truth worth
 * reporting: an old file lands without rolling anyone back, and the answer says when that
 * happened.
 */
async function readTenure(state: AppState, path: string): Promise<ImportSummary> {
  const book: TenureBook = await importTenureExport(path);
  state.importTenure(book);
  const kept = state.tenureBook;
  const fileNewest = newestWeek(book);
  const keptNewest = newestWeek(kept);
  const older =
    fileNewest !== null &&
    keptNewest !== null &&
    (fileNewest[0] < keptNewest[0] ||
      (fileNewest[0] === keptNewest[0] && fileNewest[1] < keptNewest[1]));
  const tenure: TenureImportResult = {
    fileName: basename(path),
    kept: kept.records.size,
    keptWeek: weekLabel(kept),
    older,
    fileWeek: weekLabel(book),
    // Current people only: someone marked offboarded is not on the list to cover.
    covered: tenureCount(state.associates),
    associates: currentCount(state.associates),
  };
  return { kind: 'tenure', rows: book.records.size, tenure };
}

/**
 * An associate export, folded into the one driver list: everyone in the file is added or
 * updated, and anyone with a Transporter ID the file no longer lists is marked offboarded. The
 * rows are the file's; the counts say what changed.
 */
async function readAssociates(state: AppState, path: string): Promise<ImportSummary> {
  const book = await importAssociateData(path);
  const associates = state.importAssociates(book);
  return { kind: 'associates', rows: book.rows.length, associates };
}

/**
 * Brings the file in, folding it into what is kept. When the reader refuses the file, nothing
 * changes and the reader's own words come back as a refusal.
 */
export async function importFile(
  state: AppState,
  kind: FileKind,
  path: string,
): Promise<ImportSummary> {
  try {
    return kind === 'tenure' ? await readTenure(state, path) : await readAssociates(state, path);
  } catch (error) {
    if (READER_ERRORS.some((reader) => error instanceof reader)) {
      throw new ChannelRefusal('refused', (error as Error).message);
    }
    throw error;
  }
}
