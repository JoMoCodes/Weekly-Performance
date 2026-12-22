import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DATA_TABLES, runMigrations } from './migrations';
import type { DataTable } from './migrations';
import type { Associate, AssociateBook, TenureBook } from './types';

type Row = Record<string, unknown>;

export interface StoreOptions {
  /** Used for "imported at" when a record has none. Defaults to the computer's clock. */
  now?: () => Date;
}

/** Reads and writes the driver list, the lifetime route counts and the table layouts. */
export class Store {
  readonly db: Database.Database;
  private readonly now: () => Date;

  /** `path` may be ':memory:' for a throwaway database. */
  constructor(path: string, options: StoreOptions = {}) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new Database(path);
    this.now = options.now ?? (() => new Date());
    if (path !== ':memory:') {
      // Same settings as the old version: commits append to one side file instead of creating
      // and deleting a journal every time.
      this.db.pragma('journal_mode = WAL');
      this.db.pragma('synchronous = NORMAL');
    }
    runMigrations(this.db);
  }

  /** Let go of the database file. */
  close(): void {
    this.db.close();
  }

  /** Run several changes as one: all of them land, or none do. */
  transaction<T>(work: () => T): T {
    return this.db.transaction(work)();
  }

  /** How many rows each saved-data table holds. Counts only. */
  tableCounts(): Record<DataTable, number> {
    const counts = {} as Record<DataTable, number>;
    for (const table of DATA_TABLES) {
      const row = this.db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get() as { n: number };
      counts[table] = row.n;
    }
    return counts;
  }

  private stamp(value: string | null | undefined): string {
    return value || isoSeconds(this.now());
  }

  // ----------------------------------------------------------- associates

  saveAssociates(book: AssociateBook): void {
    this.transaction(() => {
      this.db.exec('DELETE FROM associates');
      this.db.exec('DELETE FROM associates_meta');
      this.db
        .prepare('INSERT INTO associates_meta (id, source_file, imported_at) VALUES (1, ?, ?)')
        .run(book.source_file, this.stamp(book.imported_at));
      const insert = this.db.prepare(
        `INSERT OR REPLACE INTO associates
           (transporter_id, position_index, name, position, qualifications,
            id_expiration, personal_phone, work_phone, email, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      book.rows.forEach((a, index) => {
        insert.run(
          a.transporter_id,
          index,
          a.name,
          a.position,
          a.qualifications.join(', '),
          a.id_expiration || null,
          a.personal_phone,
          a.work_phone,
          a.email,
          a.status,
        );
      });
    });
  }

  loadAssociates(): AssociateBook {
    const meta = this.db.prepare('SELECT * FROM associates_meta WHERE id = 1').get() as
      Row | undefined;
    const records = this.db
      .prepare('SELECT * FROM associates ORDER BY position_index')
      .all() as Row[];
    const rows: Associate[] = records.map((r) => ({
      name: text(r.name),
      transporter_id: text(r.transporter_id),
      position: text(r.position),
      qualifications: text(r.qualifications)
        .split(',')
        .map((q) => q.trim())
        .filter(Boolean),
      id_expiration: asDate(r.id_expiration),
      personal_phone: text(r.personal_phone),
      work_phone: text(r.work_phone),
      email: text(r.email),
      status: text(r.status),
    }));
    return {
      rows,
      source_file: meta ? text(meta.source_file) : '',
      imported_at: meta ? asDateTime(meta.imported_at) : null,
    };
  }

  clearAssociates(): void {
    this.transaction(() => {
      this.db.exec('DELETE FROM associates');
      this.db.exec('DELETE FROM associates_meta');
    });
  }

  // ---------------------------------------------------------------- tenure

  /** The lifetime route counts, with where and when they last came from. */
  loadTenure(): TenureBook {
    const meta = this.db.prepare('SELECT * FROM tenure_meta WHERE id = 1').get() as Row | undefined;
    const rows = this.db
      .prepare('SELECT transporter_id, routes, year, week FROM lifetime_routes')
      .all() as Row[];
    const records: TenureBook['records'] = {};
    for (const r of rows) {
      if (!r.transporter_id || r.routes == null) continue;
      records[text(r.transporter_id)] = {
        routes: Math.trunc(Number(r.routes)),
        year: Math.trunc(Number(r.year)),
        week: Math.trunc(Number(r.week)),
      };
    }
    return {
      records,
      source_file: meta ? text(meta.source_file) : '',
      imported_at: meta ? asDateTime(meta.imported_at) : null,
    };
  }

  /**
   * Fold an import's route counts into the stored ones. Only ever moves forward: a driver
   * missing from this week's export keeps the count an earlier one gave them, and a count from
   * an older week never replaces a newer one. Returns how many counts actually landed.
   */
  saveTenure(book: TenureBook): number {
    return this.transaction(() => {
      const upsert = this.db.prepare(
        `INSERT INTO lifetime_routes (transporter_id, routes, year, week)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(transporter_id) DO UPDATE SET
           routes = excluded.routes, year = excluded.year, week = excluded.week
         WHERE (excluded.year, excluded.week, excluded.routes) > (year, week, routes)`,
      );
      let landed = 0;
      for (const [id, record] of Object.entries(book.records)) {
        landed += upsert.run(id, record.routes, record.year, record.week).changes;
      }
      this.db.exec('DELETE FROM tenure_meta');
      this.db
        .prepare('INSERT INTO tenure_meta (id, source_file, imported_at) VALUES (1, ?, ?)')
        .run(book.source_file, this.stamp(book.imported_at));
      return landed;
    });
  }

  /** Forgets every lifetime route count and where they came from. */
  clearTenure(): void {
    this.transaction(() => {
      this.db.exec('DELETE FROM lifetime_routes');
      this.db.exec('DELETE FROM tenure_meta');
    });
  }

  // --------------------------------------------------------- column layout

  /** The field names this table was last left in, or [] for untouched. */
  loadColumnOrder(view: string): string[] {
    const record = this.db.prepare('SELECT fields FROM column_order WHERE view = ?').get(view) as
      Row | undefined;
    if (!record || !record.fields) return [];
    return text(record.fields).split(',').filter(Boolean);
  }

  /** An empty list puts the table back to its usual order. */
  setColumnOrder(view: string, fields: string[]): void {
    if (fields.length > 0) {
      this.db
        .prepare('INSERT OR REPLACE INTO column_order (view, fields) VALUES (?, ?)')
        .run(view, fields.join(','));
    } else {
      this.db.prepare('DELETE FROM column_order WHERE view = ?').run(view);
    }
  }

  /** The widths set by hand on this table, keyed by field. */
  loadColumnWidths(view: string): Record<string, number> {
    const records = this.db
      .prepare('SELECT field, width FROM column_widths WHERE view = ?')
      .all(view) as Row[];
    const out: Record<string, number> = {};
    for (const r of records) if (r.width) out[text(r.field)] = Math.trunc(Number(r.width));
    return out;
  }

  /** Replace this table's hand-set widths with these. */
  setColumnWidths(view: string, widths: Record<string, number>): void {
    this.transaction(() => {
      this.db.prepare('DELETE FROM column_widths WHERE view = ?').run(view);
      const insert = this.db.prepare(
        'INSERT OR REPLACE INTO column_widths (view, field, width) VALUES (?, ?, ?)',
      );
      for (const [field, width] of Object.entries(widths))
        insert.run(view, field, Math.trunc(width));
    });
  }
}

// ------------------------------------------------------------------ helpers

/** A stored value as text; empty or missing becomes ''. */
function text(value: unknown): string {
  return value == null || value === '' ? '' : String(value);
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** 'YYYY-MM-DD' if the value is a real calendar day, else null. */
export function asDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const m = DATE_ONLY.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  const real =
    probe.getUTCFullYear() === y && probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === d;
  return real ? value : null;
}

const DATE_TIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/;

/** The value if it reads as a date and time, else null. */
export function asDateTime(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const m = DATE_TIME.exec(value);
  if (!m || !asDate(m[1])) return null;
  if (Number(m[2]) > 23 || Number(m[3]) > 59 || Number(m[4] ?? 0) > 59) return null;
  return value;
}

/** Local date and time to the second, like Python's isoformat(timespec="seconds"). */
function isoSeconds(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}` +
    `T${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`
  );
}
