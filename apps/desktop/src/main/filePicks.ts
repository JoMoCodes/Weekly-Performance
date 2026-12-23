// What the file window says and shows for each kind of file. The titles are what people read.

import type { FileKind } from '../shared/channels/files';

export interface PickSpec {
  title: string;
  filters: Array<{ name: string; extensions: string[] }>;
}

const CSV = { name: 'CSV file', extensions: ['csv'] };
const ANY = { name: 'All files', extensions: ['*'] };

export const PICKS: Record<FileKind, PickSpec> = {
  associates: { title: 'Choose the associate list (CSV)', filters: [CSV, ANY] },
  tenure: { title: 'Choose the Tenured Workforce file (CSV)', filters: [CSV, ANY] },
};
