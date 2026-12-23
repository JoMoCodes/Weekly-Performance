// "What's new" notes, shown once after the app updates and on the Features log page.
//
// Add an entry at the top for every release, newest first. Write them like you are
// explaining to a five-year-old: plain words, short sentences, no code or file names
// (see CLAUDE.md). The test fails if the newest note does not match the app's version.

export interface ReleaseNote {
  version: string;
  items: string[];
}

export const RELEASE_NOTES: readonly ReleaseNote[] = [
  {
    version: '1.1.0',
    items: [
      'You can now sign in with Google to send the reports. Open Settings, go to Email, and click Sign in with Google.',
      'You sign in on Google’s own page, in your web browser. The app never sees your Google password.',
      'The app can only send email from your account. It cannot read your mail.',
      'Already using an app password? It still works, and nothing changes unless you sign in with Google.',
    ],
  },
  {
    version: '1.0.0',
    items: [
      'Weekly Performance is now an app of its own. It is the weekly scorecards part of Loadout Builder, without the rosters, vans and route sheets.',
      'Bring in your driver list on Associates, and the weekly files on Scorecards, on the Imports tab.',
      'The Dashboard, the driver reports and emailing them work the same way as before.',
      'Used the older Weekly Performance App? The first time you open this one, it offers to bring your data over.',
      'It keeps its own saved data. Nothing in Loadout Builder is changed, and nothing is copied from it.',
    ],
  },
];

/** Compares "1.2.3" style versions: negative if a < b, 0 if equal, positive if a > b. */
export function compareVersions(a: string, b: string): number {
  const parts = (version: string): number[] =>
    String(version)
      .split('-')[0]!
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);
  const pa = parts(a);
  const pb = parts(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const difference = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

/** Notes for versions after `fromVersion` up to and including `toVersion`, newest first. */
export function notesBetween(
  fromVersion: string,
  toVersion: string,
  notes: readonly ReleaseNote[] = RELEASE_NOTES,
): ReleaseNote[] {
  return notes.filter(
    (note) =>
      compareVersions(note.version, fromVersion) > 0 &&
      compareVersions(note.version, toVersion) <= 0,
  );
}
