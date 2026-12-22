// How the driver list and the lifetime route counts are kept between runs: the shapes the saved
// data uses, and turning them into the core's own (and back).

import { createAssociate, type Associate, type AssociateBook } from '../models/associates';
import type { TenureBook, TenureRecord } from '../models/tenure';

export interface StoredAssociate {
  name: string;
  transporter_id: string;
  position: string;
  qualifications: string[];
  id_expiration: string | null;
  personal_phone: string;
  work_phone: string;
  email: string;
  status: string;
}

export interface StoredAssociateBook {
  rows: StoredAssociate[];
  source_file: string;
  imported_at: string | null;
}

export interface StoredTenureBook {
  records: Record<string, TenureRecord>;
  source_file: string;
  imported_at: string | null;
}

/** The saved-data calls the state makes. `Store` from @weekly/storage provides all of them. */
export interface StateStore {
  saveAssociates(book: StoredAssociateBook): void;
  loadAssociates(): StoredAssociateBook;
  clearAssociates(): void;
  loadTenure(): StoredTenureBook;
  saveTenure(book: StoredTenureBook): number;
  clearTenure(): void;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** A moment as saved text: local date and time to the second. */
export function stampText(value: Date | null): string | null {
  if (value === null) return null;
  return (
    `${value.getFullYear()}-${pad2(value.getMonth() + 1)}-${pad2(value.getDate())}` +
    `T${pad2(value.getHours())}:${pad2(value.getMinutes())}:${pad2(value.getSeconds())}`
  );
}

/** Saved text back to a moment (read as local time), or null. */
export function stampDate(value: string | null): Date | null {
  if (!value) return null;
  const parsed = new Date(value.replace(' ', 'T'));
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function associateFromStored(a: StoredAssociate): Associate {
  return createAssociate({
    name: a.name,
    transporterId: a.transporter_id,
    position: a.position,
    qualifications: [...a.qualifications],
    idExpiration: a.id_expiration,
    personalPhone: a.personal_phone,
    workPhone: a.work_phone,
    email: a.email,
    status: a.status,
  });
}

export function associateToStored(a: Associate): StoredAssociate {
  return {
    name: a.name,
    transporter_id: a.transporterId,
    position: a.position,
    qualifications: [...a.qualifications],
    id_expiration: a.idExpiration,
    personal_phone: a.personalPhone,
    work_phone: a.workPhone,
    email: a.email,
    status: a.status,
  };
}

export function associatesFromStored(book: StoredAssociateBook): AssociateBook {
  return {
    rows: book.rows.map(associateFromStored),
    sourceFile: book.source_file,
    importedAt: stampDate(book.imported_at),
  };
}

export function associatesToStored(book: AssociateBook): StoredAssociateBook {
  return {
    rows: book.rows.map(associateToStored),
    source_file: book.sourceFile,
    imported_at: stampText(book.importedAt),
  };
}

export function tenureFromStored(book: StoredTenureBook): TenureBook {
  return {
    records: new Map(Object.entries(book.records).map(([id, r]) => [id, { ...r }])),
    sourceFile: book.source_file,
    importedAt: stampDate(book.imported_at),
  };
}

export function tenureToStored(book: TenureBook): StoredTenureBook {
  return {
    records: Object.fromEntries([...book.records].map(([id, r]) => [id, { ...r }])),
    source_file: book.sourceFile,
    imported_at: stampText(book.importedAt),
  };
}
