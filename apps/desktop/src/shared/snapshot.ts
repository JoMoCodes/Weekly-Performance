// What a page needs to draw itself, in one plain object. The main process builds it from the
// core's AppState; pages read it and never keep their own copy of the data.
//
// It crosses to the page by structured clone: Map, Set and Date arrive as themselves, but a class
// instance would lose its methods. Everything here is therefore plain data (see
// stateHost.test.ts, which walks a real snapshot and fails on any class instance).

import type { Associate, ExpiryState } from '@weekly/core';
import type { PerfSnapshot } from './performance';

export interface AssociateView {
  associate: Associate;
  /** The kinds of van they may drive ("CDV EDV"). */
  vanBadges: string;
  idState: ExpiryState;
  daysUntilIdExpiry: number | null;
}

export interface TenureSummary {
  /** Drivers the Tenured Workforce file has a count for. */
  records: number;
  sourceFile: string;
  importedAt: Date | null;
  /** Associates that now carry a count. */
  associatesWithCount: number;
  /** The newest week any kept count was read in ("Week 34, 2026"), or ''. */
  weekLabel: string;
}

/** Which file a list came from and when, for the line under a page's heading. */
export interface SourceInfo {
  sourceFile: string;
  importedAt: Date | null;
}

export interface SnapshotCounts {
  associates: number;
  activeAssociates: number;
}

export interface AppSnapshot {
  /** Goes up by one after every command. Compare it with `state:changed`. */
  revision: number;
  /** The day the main process counted as today (IDs are checked against it). */
  today: string;
  /** "real" is the person's saved data; "demo" is the made-up data. */
  mode: 'real' | 'demo';
  associates: AssociateView[];
  /** Where the associate list came from. */
  sources: { associates: SourceInfo };
  tenure: TenureSummary;
  counts: SnapshotCounts;
  /** The weekly performance data in brief (the pages ask for the rest with a query). */
  performance: PerfSnapshot;
}
