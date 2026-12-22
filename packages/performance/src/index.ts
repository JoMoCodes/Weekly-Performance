// Weekly performance: models, file readers and the numbers worked out from them.
//
// This main entry holds the models and rules, the analysis (averages, ranks, trends, coaching,
// ID expiry, ...) and the verification export. The file readers live in their own entry, the
// same way @weekly/core does it:
//
//   import { parseScorecards } from '@weekly/performance/importers';

export const PERFORMANCE_NAME = '@weekly/performance';

export * from './models';
export * from './analysis';
export * from './export';
