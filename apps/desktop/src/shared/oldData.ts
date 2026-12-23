// Bringing over the old Weekly Performance App's saved data: the shapes shared by the main process and the page,
// and the plain words for what was brought over.

/** What the app knows about the old app's data right now. */
export interface OldDataFind {
  /** The old app's file is in its usual place on this computer. */
  found: boolean;
  /** This app has no saved data yet, so nothing can be overwritten. */
  empty: boolean;
  /** Demo mode is on, so the real saved data is not in use. */
  demo: boolean;
}

export interface OldDataCount {
  /** The name of the table in the saved data. Only used to find the words for it. */
  table: string;
  /** How many rows ended up in this app. */
  imported: number;
}

export interface OldDataResult {
  /** "skipped" means this app already had saved data, so nothing was brought over. */
  status: 'imported' | 'skipped';
  counts: OldDataCount[];
}

/** Where the data comes from: the old app's usual place, or a file the person chose. */
export const OLD_DATA_SOURCES = ['usual', 'chosen'] as const;
export type OldDataSource = (typeof OLD_DATA_SOURCES)[number];

/** "a, b and c". */
export function joinWords(phrases: readonly string[]): string {
  if (phrases.length <= 1) return phrases[0] ?? '';
  return `${phrases.slice(0, -1).join(', ')} and ${phrases[phrases.length - 1]}`;
}
