import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Store } from './store';

// Made-up people and IDs, all taken from packages/fixtures/manifest.json.
const CARMEN = { name: 'Carmen Abernathy', id: 'AK92X3BJNUBTF' };

describe('after closing and reopening the file', () => {
  it('everything the app keeps is still there', () => {
    const dir = mkdtempSync(join(tmpdir(), 'weekly-test-'));
    try {
      const path = join(dir, 'weekly.db');
      const first = new Store(path);
      first.saveAssociates({
        rows: [
          {
            name: CARMEN.name,
            transporter_id: CARMEN.id,
            position: '',
            qualifications: ['EDV'],
            id_expiration: null,
            personal_phone: '',
            work_phone: '',
            email: '',
            status: '',
          },
        ],
        source_file: 'a.csv',
        imported_at: '2026-08-30T15:42:30',
      });
      first.saveTenure({
        records: { [CARMEN.id]: { routes: 7, year: 2026, week: 19 } },
        source_file: 't.csv',
        imported_at: '2026-08-30T15:45:18',
      });
      first.setColumnOrder('associates', ['name', 'status']);
      first.setColumnWidths('associates', { name: 90 });
      const counts = first.tableCounts();
      first.close();

      const again = new Store(path);
      expect(again.tableCounts()).toEqual(counts);
      expect(again.loadAssociates().rows[0]?.transporter_id).toBe(CARMEN.id);
      expect(again.loadTenure().records[CARMEN.id]?.routes).toBe(7);
      expect(again.loadColumnOrder('associates')).toEqual(['name', 'status']);
      expect(again.loadColumnWidths('associates')).toEqual({ name: 90 });
      again.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('tenure and associates are stored apart', () => {
  it('re-importing or clearing associates does not touch route counts', () => {
    const store = new Store(':memory:');
    store.saveTenure({
      records: { [CARMEN.id]: { routes: 7, year: 2026, week: 19 } },
      source_file: 't.csv',
      imported_at: null,
    });
    store.saveAssociates({ rows: [], source_file: 'a.csv', imported_at: null });
    store.clearAssociates();
    expect(store.loadTenure().records[CARMEN.id]?.routes).toBe(7);
    store.saveTenure({ records: {}, source_file: 't2.csv', imported_at: null });
    store.saveAssociates({ rows: [], source_file: 'a2.csv', imported_at: null });
    expect(store.loadTenure().records[CARMEN.id]?.routes).toBe(7);
    store.close();
  });
});
