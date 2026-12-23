// Turns the core's AppState into the plain snapshot the pages draw from.
//
// Everything in the result is plain data (objects, arrays, Map, Set, Date, text, numbers), because
// it crosses to the page by structured clone, which drops the methods of a class instance.
// `stateHost.test.ts` walks a real snapshot to keep it that way.

import {
  activeCount,
  daysUntilIdExpiry,
  idState,
  tenureCount,
  vanBadges,
  weekLabel,
  type AppState,
  type IsoDate,
} from '@weekly/core';
import { EMPTY_PERF_SNAPSHOT } from '../shared/performance';
import type { PerfSnapshot } from '../shared/performance';
import type { AppSnapshot, AssociateView } from '../shared/snapshot';

export interface SnapshotOptions {
  today: IsoDate;
  revision: number;
  mode: 'real' | 'demo';
  /** The weekly performance data in brief. Empty when the main process has none to give. */
  performance?: PerfSnapshot;
}

export function buildSnapshot(state: AppState, options: SnapshotOptions): AppSnapshot {
  const { today } = options;
  const associates: AssociateView[] = state.associates.rows.map((associate) => ({
    associate,
    vanBadges: vanBadges(associate),
    idState: idState(associate, today),
    daysUntilIdExpiry: daysUntilIdExpiry(associate, today),
  }));

  return {
    revision: options.revision,
    today,
    mode: options.mode,
    associates,
    sources: {
      associates: {
        sourceFile: state.associates.sourceFile,
        importedAt: state.associates.importedAt,
      },
    },
    tenure: {
      records: state.tenureBook.records.size,
      sourceFile: state.tenureBook.sourceFile,
      importedAt: state.tenureBook.importedAt,
      associatesWithCount: tenureCount(state.associates),
      weekLabel: weekLabel(state.tenureBook),
    },
    performance: options.performance ?? EMPTY_PERF_SNAPSHOT,
    counts: {
      associates: associates.length,
      activeAssociates: activeCount(state.associates),
    },
  };
}
