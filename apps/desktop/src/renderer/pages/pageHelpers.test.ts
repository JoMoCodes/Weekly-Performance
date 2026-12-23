// The small rules and wordings behind the Associates page, checked on their own with hand-made
// rows. Names and IDs come from the made-up people in
// packages/fixtures/manifest.json.

import { createAssociate, type Associate } from '@weekly/core';
import { describe, expect, it } from 'vitest';
import type { AppSnapshot, AssociateView } from '../../shared/snapshot';
import {
  ALL_QUALS,
  ALL_STATUSES,
  CURRENT_STATUSES,
  STATUS_OPTIONS,
  associateCell,
  associateCountLine,
  associateTone,
  associatesImportedMessage,
  expiryText,
  passesAssociateFilters,
  tenureImportedMessage,
} from './associates/associateRows';

// ---- made-up people and IDs (all from the fixtures' manifest)
const CARMEN = { name: 'Carmen Abernathy', id: 'A047LNAN5VQIQR' };
const BARRETT = { name: 'Barrett Ainsworth', id: 'A083QLD1CI9YSZ' };
const COLTON = { name: 'Colton Alderman', id: 'A08Z3QTIYAI58G' };

function person(who: { name: string; id: string }, values: Partial<Associate> = {}): AssociateView {
  const associate = createAssociate({
    name: who.name,
    transporterId: who.id,
    status: 'ACTIVE',
    qualifications: ['EDV'],
    ...values,
  });
  return {
    associate,
    vanBadges: associate.qualifications.includes('EDV') ? 'EDV' : '',
    idState: 'ok',
    daysUntilIdExpiry: null,
  };
}

describe('the Associates tables', () => {
  it('write an ID expiry with its state in words, and colour it', () => {
    const expiring = {
      ...person(CARMEN, { idExpiration: '2026-10-01' }),
      idState: 'expiring' as const,
      daysUntilIdExpiry: 20,
    };
    expect(expiryText(expiring)).toEqual({ text: '2026-10-01  (20d left)', tone: 'warn' });
    const expired = {
      ...person(CARMEN, { idExpiration: '2026-08-01' }),
      idState: 'expired' as const,
    };
    expect(expiryText(expired)).toEqual({ text: '2026-08-01  (expired)', tone: 'bad' });
    expect(expiryText(person(CARMEN, { idExpiration: '2027-01-01' }))).toEqual({
      text: '2027-01-01',
      tone: '',
    });
    expect(expiryText(person(CARMEN)).text).toBe('');
    expect(associateTone(expired)).toBe('bad');
    expect(associateTone(person(BARRETT, { status: 'INACTIVE' }))).toBe('ghost');
    expect(associateTone(person(CARMEN))).toBeUndefined();
  });

  it('show a lifetime route count, or nothing where none has been read', () => {
    expect(associateCell(person(CARMEN, { tenure: 158 }), 'tenure')).toBe('158');
    expect(associateCell(person(CARMEN, { tenure: 0 }), 'tenure')).toBe('0');
    expect(associateCell(person(CARMEN), 'tenure')).toBe('');
  });

  it('show everyone but the offboarded by default, and count only them', () => {
    const gone = person(BARRETT, { status: 'OFFBOARDED' });
    const here = person(CARMEN, { status: 'ACTIVE' });
    expect(STATUS_OPTIONS).toEqual(['Current', 'All statuses', 'ACTIVE', 'INACTIVE', 'OFFBOARDED']);
    expect(passesAssociateFilters(gone, CURRENT_STATUSES, ALL_QUALS)).toBe(false);
    expect(passesAssociateFilters(here, CURRENT_STATUSES, ALL_QUALS)).toBe(true);
    expect(passesAssociateFilters(gone, ALL_STATUSES, ALL_QUALS)).toBe(true);
    expect(passesAssociateFilters(gone, 'OFFBOARDED', ALL_QUALS)).toBe(true);
    expect(passesAssociateFilters(here, 'OFFBOARDED', ALL_QUALS)).toBe(false);
    expect(associateTone(gone)).toBe('ghost');
    const snap = {
      associates: [here, gone, person(COLTON, { status: 'INACTIVE' })],
      counts: { activeAssociates: 1 },
    } as unknown as AppSnapshot;
    expect(associateCountLine(snap)).toBe('2 associates  -  1 active');
  });

  it('say how many were new, updated or offboarded when the list comes in', () => {
    expect(
      associatesImportedMessage(78, 'AssociateData.csv', {
        added: 3,
        updated: 75,
        offboarded: 2,
      }),
    ).toBe('Imported 78 associates from AssociateData.csv: 3 new, 75 updated, 2 offboarded.');
    expect(
      associatesImportedMessage(4, 'A.csv', {
        added: 4,
        updated: 0,
        offboarded: 0,
      }),
    ).toBe('Imported 4 associates from A.csv: 4 new.');
    expect(associatesImportedMessage(4, 'A.csv')).toBe('Imported 4 associates from A.csv.');
  });

  it('filter by status and a single qualification', () => {
    const view = person(CARMEN, { qualifications: ['EDV', 'DOT'] });
    expect(passesAssociateFilters(view, ALL_STATUSES, ALL_QUALS)).toBe(true);
    expect(passesAssociateFilters(view, 'INACTIVE', ALL_QUALS)).toBe(false);
    expect(passesAssociateFilters(view, 'ACTIVE', 'dot')).toBe(true);
    expect(passesAssociateFilters(view, 'ACTIVE', 'Step Van')).toBe(false);
  });

  it('say what a Tenured Workforce file did, and when it was older than what is kept', () => {
    const base = {
      fileName: 'Tenured_Workforce_X.csv',
      fileWeek: 'Week 34, 2026',
      kept: 167,
      keptWeek: 'Week 35, 2026',
      older: false,
      covered: 68,
      associates: 78,
    };
    expect(tenureImportedMessage(base)).toBe(
      'Imported Tenured_Workforce_X.csv. Lifetime routes for 167 drivers, through Week 35, 2026. 68/78 associates covered.',
    );
    expect(tenureImportedMessage({ ...base, older: true })).toBe(
      "Imported Tenured_Workforce_X.csv (Week 34, 2026) - older than what's on file, newer counts kept. Lifetime routes for 167 drivers, through Week 35, 2026. 68/78 associates covered.",
    );
    expect(tenureImportedMessage({ ...base, associates: 0, covered: 0 })).toContain(
      'Import associate data to see them against their records.',
    );
  });
});
