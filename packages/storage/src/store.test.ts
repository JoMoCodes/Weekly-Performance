import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Store } from './store';

// Made-up people and IDs, all taken from packages/fixtures/manifest.json.
const CARMEN = { name: 'Carmen Abernathy', id: 'AK92X3BJNUBTF' };
const RHEA = { name: 'Rhea Ravenscroft', id: 'A8KSSZB6LALEOL' };
let store: Store;
beforeEach(() => {
  store = new Store(':memory:', { now: () => new Date(2026, 8, 1, 7, 5, 9) });
});
afterEach(() => store.close());

describe('associates', () => {
  it('round-trips the book, keeping order and splitting qualifications', () => {
    const book = {
      rows: [
        {
          name: CARMEN.name,
          transporter_id: CARMEN.id,
          position: 'Driver',
          qualifications: ['EDV', 'Step Van'],
          id_expiration: '2032-05-19',
          personal_phone: '',
          work_phone: '',
          email: '',
          status: 'ACTIVE',
        },
        {
          name: RHEA.name,
          transporter_id: RHEA.id,
          position: '',
          qualifications: [],
          id_expiration: null,
          personal_phone: '',
          work_phone: '',
          email: '',
          status: '',
        },
      ],
      source_file: 'associates.csv',
      imported_at: '2026-08-30T15:42:30',
    };
    store.saveAssociates(book);
    expect(store.loadAssociates()).toEqual(book);
    store.clearAssociates();
    expect(store.loadAssociates().rows).toEqual([]);
  });
});

describe('tenure', () => {
  const book = (year: number, week: number, routes: number, file = 'tenure.csv') => ({
    records: { [CARMEN.id]: { routes, year, week } },
    source_file: file,
    imported_at: '2026-08-30T15:45:18',
  });

  it('round-trips counts with the source', () => {
    expect(store.saveTenure(book(2026, 19, 115))).toBe(1);
    expect(store.loadTenure()).toEqual(book(2026, 19, 115));
  });

  it('only moves forward: newer weeks win, older weeks change nothing', () => {
    store.saveTenure(book(2026, 19, 115));
    expect(store.saveTenure(book(2026, 18, 100))).toBe(0);
    expect(store.loadTenure().records[CARMEN.id]).toEqual({ routes: 115, year: 2026, week: 19 });
    expect(store.saveTenure(book(2026, 20, 120))).toBe(1);
    expect(store.loadTenure().records[CARMEN.id]).toEqual({ routes: 120, year: 2026, week: 20 });
  });

  it('keeps a driver who is missing from a later import', () => {
    store.saveTenure(book(2026, 19, 115));
    store.saveTenure({ records: {}, source_file: 'later.csv', imported_at: null });
    const loaded = store.loadTenure();
    expect(loaded.records[CARMEN.id]?.routes).toBe(115);
    expect(loaded.source_file).toBe('later.csv');
  });

  it('clears every count and the source, and a later import starts afresh', () => {
    store.saveTenure(book(2026, 19, 115));
    store.clearTenure();
    expect(store.loadTenure()).toEqual({ records: {}, source_file: '', imported_at: null });
    // An older week lands again once the newer count is gone.
    expect(store.saveTenure(book(2026, 18, 100))).toBe(1);
    expect(store.loadTenure().records[CARMEN.id]?.routes).toBe(100);
  });
});

describe('column layout', () => {
  it('saves and resets the column order', () => {
    expect(store.loadColumnOrder('associates')).toEqual([]);
    store.setColumnOrder('associates', ['name', 'status', 'email']);
    expect(store.loadColumnOrder('associates')).toEqual(['name', 'status', 'email']);
    expect(store.loadColumnOrder('lifetime-routes')).toEqual([]);
    store.setColumnOrder('associates', []);
    expect(store.loadColumnOrder('associates')).toEqual([]);
  });

  it('replaces hand-set widths per table', () => {
    store.setColumnWidths('associates', { vehicle: 90, driver: 140 });
    store.setColumnWidths('lifetime-routes', { name: 70 });
    store.setColumnWidths('associates', { vehicle: 95 });
    expect(store.loadColumnWidths('associates')).toEqual({ vehicle: 95 });
    expect(store.loadColumnWidths('lifetime-routes')).toEqual({ name: 70 });
  });
});

describe('transactions', () => {
  it('lands all of a group of changes or none', () => {
    expect(() =>
      store.transaction(() => {
        store.setColumnOrder('associates', ['name']);
        throw new Error('stop');
      }),
    ).toThrow('stop');
    expect(store.loadColumnOrder('associates')).toEqual([]);
  });
});
