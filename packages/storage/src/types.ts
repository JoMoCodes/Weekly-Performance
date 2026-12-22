// Plain records the Store reads and writes. Field names match the database columns on purpose.
// Days are 'YYYY-MM-DD' text and times are 'YYYY-MM-DDTHH:MM:SS' text, so nothing shifts with
// the computer's time zone.

export interface Associate {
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

export interface AssociateBook {
  rows: Associate[];
  source_file: string;
  imported_at: string | null;
}

export interface TenureRecord {
  routes: number;
  year: number;
  week: number;
}

export interface TenureBook {
  /** Transporter ID -> lifetime route count */
  records: Record<string, TenureRecord>;
  source_file: string;
  imported_at: string | null;
}
