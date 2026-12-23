// Model records and their helpers. Expected answers come from the old Python models run on the
// same inputs (dates are fixed so the answers do not depend on the day the tests run).

import { describe, expect, it } from 'vitest';
import {
  activeCount,
  byTransporterId,
  canDriveEdv,
  canDriveStepVan,
  createAssociate,
  createAssociateBook,
  daysUntilIdExpiry,
  idState,
  isActive,
  isDotCertified,
  qualificationCounts,
  qualificationVocabulary,
  qualificationsLabel,
  tenureCount,
  tenureLabel,
  tenureRoutes,
  vanBadges,
} from './associates';
import {
  longDateLabel,
  daysBetween,
  makeDate,
  parseDateFormats,
  strptimeDate,
  todayDate,
} from './dates';
import {
  createTenureBook,
  newestWeek,
  tenureCountFor,
  tenureStamp,
  weekLabel,
  isNewerStamp,
} from './tenure';

const TODAY = '2026-09-01';
const sorted = <K, V>(map: Map<K, V>) =>
  [...map.entries()].sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1));

const ASSOCIATES = [
  {
    qualifications: [],
    idExpiration: null,
    badges: '',
    label: '',
    edv: false,
    step: false,
    dot: false,
    days: null,
    state: 'unknown',
    tenureRoutes: 0,
    tenureLabel: '',
    active: true,
  },
  {
    qualifications: ['CDV', 'EDV', 'Step Van', 'DOT'],
    idExpiration: '2026-08-31',
    badges: 'CDV EDV SV DOT',
    label: 'CDV, EDV, Step Van, DOT',
    edv: true,
    step: true,
    dot: true,
    days: -1,
    state: 'expired',
    tenureRoutes: 12,
    tenureLabel: '12',
    active: true,
  },
  {
    qualifications: ['edv '],
    idExpiration: '2026-09-01',
    badges: 'EDV',
    label: 'edv ',
    edv: true,
    step: false,
    dot: false,
    days: 0,
    state: 'expiring',
    tenureRoutes: 12,
    tenureLabel: '12',
    active: true,
  },
  {
    qualifications: ['Standard Parcel'],
    idExpiration: '2026-10-16',
    badges: '',
    label: 'Standard Parcel',
    edv: false,
    step: false,
    dot: false,
    days: 45,
    state: 'expiring',
    tenureRoutes: 12,
    tenureLabel: '12',
    active: true,
  },
  {
    qualifications: ['Step Van', 'DOT'],
    idExpiration: '2026-10-17',
    badges: 'SV DOT',
    label: 'Step Van, DOT',
    edv: false,
    step: true,
    dot: true,
    days: 46,
    state: 'ok',
    tenureRoutes: 12,
    tenureLabel: '12',
    active: true,
  },
  {
    qualifications: ['EDV'],
    idExpiration: '2027-02-28',
    badges: 'EDV',
    label: 'EDV',
    edv: true,
    step: false,
    dot: false,
    days: 180,
    state: 'ok',
    tenureRoutes: 12,
    tenureLabel: '12',
    active: true,
  },
];

describe('associates', () => {
  it.each(ASSOCIATES)('reads the record of %j', (expected) => {
    const associate = createAssociate({
      qualifications: expected.qualifications,
      idExpiration: expected.idExpiration,
      tenure: expected.qualifications.length === 0 ? null : 12,
      status: ' active ',
    });
    expect(vanBadges(associate)).toBe(expected.badges);
    expect(qualificationsLabel(associate)).toBe(expected.label);
    expect(canDriveEdv(associate)).toBe(expected.edv);
    expect(canDriveStepVan(associate)).toBe(expected.step);
    expect(isDotCertified(associate)).toBe(expected.dot);
    expect(daysUntilIdExpiry(associate, TODAY)).toBe(expected.days);
    expect(idState(associate, TODAY)).toBe(expected.state);
    expect(tenureRoutes(associate)).toBe(expected.tenureRoutes);
    expect(tenureLabel(associate)).toBe(expected.tenureLabel);
    expect(isActive(associate)).toBe(expected.active);
  });

  it('counts and indexes a book', () => {
    const expected = {
      active: 2,
      tenure: 2,
      counts: [
        ['CDV', 1],
        ['EDV', 2],
        ['Step Van', 1],
      ],
      vocabulary: ['CDV', 'EDV', 'Step Van'],
      byId: [
        ['T1', 'D'],
        ['T2', 'B'],
      ],
    };
    const book = createAssociateBook({
      rows: [
        createAssociate({
          name: 'A',
          transporterId: 'T1',
          qualifications: ['EDV', 'CDV'],
          status: 'ACTIVE',
          tenure: 5,
        }),
        createAssociate({
          name: 'B',
          transporterId: 'T2',
          qualifications: ['EDV'],
          status: 'Inactive',
        }),
        createAssociate({
          name: 'C',
          transporterId: '',
          qualifications: ['Step Van'],
          status: 'active',
          tenure: 0,
        }),
        createAssociate({ name: 'D', transporterId: 'T1', qualifications: [], status: '' }),
      ],
    });
    expect(activeCount(book)).toBe(expected.active);
    expect(tenureCount(book)).toBe(expected.tenure);
    expect(sorted(qualificationCounts(book))).toEqual(expected.counts);
    expect(qualificationVocabulary(book)).toEqual(expected.vocabulary);
    expect(sorted(new Map([...byTransporterId(book)].map(([id, a]) => [id, a.name])))).toEqual(
      expected.byId,
    );
  });
});

describe('tenure books', () => {
  it('names the newest week', () => {
    const expected = {
      empty: ['', null, null],
      label: 'Week 34, 2026',
      newest: [2026, 34],
      count: [1, null],
      stamp: [2, 3, 1],
    };
    const book = createTenureBook();
    expect([weekLabel(book), newestWeek(book), tenureCountFor(book, 'x')]).toEqual(expected.empty);
    book.records.set('T1', { routes: 5, year: 2026, week: 9 });
    book.records.set('T2', { routes: 7, year: 2025, week: 52 });
    book.records.set('T3', { routes: 1, year: 2026, week: 34 });
    expect(weekLabel(book)).toBe(expected.label);
    expect(newestWeek(book)).toEqual(expected.newest);
    expect([tenureCountFor(book, 'T3'), tenureCountFor(book, 'nope')]).toEqual(expected.count);
    expect(tenureStamp({ routes: 1, year: 2, week: 3 })).toEqual(expected.stamp);
  });

  it('lets a newer week win, and on the same week the higher count', () => {
    const older = { routes: 99, year: 2026, week: 33 };
    const newer = { routes: 1, year: 2026, week: 34 };
    expect(isNewerStamp(newer, older)).toBe(true);
    expect(isNewerStamp(older, newer)).toBe(false);
    expect(isNewerStamp({ ...newer, routes: 2 }, newer)).toBe(true);
    expect(isNewerStamp(newer, newer)).toBe(false);
  });
});

describe('dates', () => {
  it.each([
    ['2026-09-01', 'Tuesday, September 01 2026'],
    ['2026-02-28', 'Saturday, February 28 2026'],
    ['2027-12-31', 'Friday, December 31 2027'],
    ['2024-02-29', 'Thursday, February 29 2024'],
    ['2026-01-04', 'Sunday, January 04 2026'],
  ] as Array<[string, string]>)('writes %s as %s', (iso, label) => {
    expect(longDateLabel(iso)).toBe(label);
  });

  it('makes only real days', () => {
    expect(makeDate(2026, 2, 29)).toBeNull();
    expect(makeDate(2024, 2, 29)).toBe('2024-02-29');
    expect(makeDate(2026, 13, 1)).toBeNull();
    expect(makeDate(0, 1, 1)).toBeNull();
    expect(makeDate(10000, 1, 1)).toBeNull();
    expect(makeDate(2026, 4, 31)).toBeNull();
  });

  it('counts days between two days', () => {
    expect(daysBetween('2026-10-16', '2026-09-01')).toBe(45);
    expect(daysBetween('2026-08-31', '2026-09-01')).toBe(-1);
    expect(daysBetween('2027-03-01', '2026-03-01')).toBe(365);
  });

  it('reads dates the way the old strptime did', () => {
    expect(strptimeDate('2026-9-1', '%Y-%m-%d')).toBe('2026-09-01');
    expect(strptimeDate('9/1/2026', '%m/%d/%Y')).toBe('2026-09-01');
    expect(strptimeDate('09/01/26', '%m/%d/%y')).toBe('2026-09-01');
    expect(strptimeDate('09/01/69', '%m/%d/%y')).toBe('1969-09-01');
    expect(strptimeDate('09/01/68', '%m/%d/%y')).toBe('2068-09-01');
    expect(strptimeDate('2026-09-01x', '%Y-%m-%d')).toBeNull();
    expect(strptimeDate('2026-02-30', '%Y-%m-%d')).toBeNull();
    expect(strptimeDate('Sep 05 2026', '%b %d %Y')).toBe('2026-09-05');
    expect(strptimeDate('sep  5 2026', '%b %d %Y')).toBe('2026-09-05');
    expect(strptimeDate('Foo 05 2026', '%b %d %Y')).toBeNull();
    expect(parseDateFormats('31/12/2026', ['%m/%d/%Y', '%d/%m/%Y'])).toBe('2026-12-31');
    expect(parseDateFormats('nope', ['%m/%d/%Y'])).toBeNull();
    expect(() => strptimeDate('1', '%Z')).toThrow();
  });

  it('knows today', () => {
    expect(todayDate(new Date(2026, 8, 1, 23, 59))).toBe('2026-09-01');
  });
});
