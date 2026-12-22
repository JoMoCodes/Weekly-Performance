// The shared state: the driver list and each driver's lifetime route count, held in memory and
// saved as it changes. The weekly performance numbers are kept apart (the `perf_` tables), and
// read the driver list from here.

import {
  createAssociateBook,
  mergeAssociateBooks,
  type AssociateBook,
  type AssociateMergeCounts,
  type MergeOptions,
} from '../models/associates';
import { createTenureBook, tenureCountFor, type TenureBook } from '../models/tenure';
import {
  associatesFromStored,
  associatesToStored,
  tenureFromStored,
  tenureToStored,
  type StateStore,
} from './store';

export class AppState {
  readonly store: StateStore;
  associates: AssociateBook = createAssociateBook();
  tenureBook: TenureBook = createTenureBook();
  private readonly listeners: Array<() => void> = [];

  constructor(store: StateStore) {
    this.store = store;
  }

  subscribe(callback: () => void): void {
    this.listeners.push(callback);
  }

  notify(): void {
    for (const callback of this.listeners) callback();
  }

  loadAll(): void {
    this.associates = associatesFromStored(this.store.loadAssociates());
    this.tenureBook = tenureFromStored(this.store.loadTenure());
    this.applyTenure();
  }

  /**
   * Fold an associate export read by `importAssociateData` into the list. Everyone in the file is
   * added or updated; anyone with a Transporter ID the file no longer lists is kept and marked
   * offboarded (see `mergeAssociateBooks`). The counts say what happened.
   */
  importAssociates(file: AssociateBook, options: MergeOptions = {}): AssociateMergeCounts {
    const { book, counts } = mergeAssociateBooks(this.associates, file, options);
    this.store.saveAssociates(associatesToStored(book));
    this.associates = book;
    this.applyTenure();
    this.notify();
    return counts;
  }

  clearAssociates(): void {
    this.store.clearAssociates();
    this.associates = createAssociateBook();
    this.notify();
  }

  /**
   * Read the associate list back from the saved data. For when another part of the app wrote
   * to it (the weekly scorecards add a driver they name and the list does not know; the old
   * Weekly Performance App's data brings its drivers over), so the list here is not stale.
   */
  reloadAssociates(): void {
    this.associates = associatesFromStored(this.store.loadAssociates());
    this.applyTenure();
    this.notify();
  }

  /**
   * Fold a Tenured Workforce export (read by `importTenureExport`) into the stored counts. Only
   * ever forward: the saved data decides which count is newer, and the book is read back from it.
   */
  importTenure(book: TenureBook): TenureBook {
    this.store.saveTenure(tenureToStored(book));
    this.tenureBook = tenureFromStored(this.store.loadTenure());
    this.applyTenure();
    this.notify();
    return book;
  }

  /**
   * Forget every lifetime route count and where they came from. The associate list is
   * kept; the next Tenured Workforce file starts the counts afresh.
   */
  clearTenure(): void {
    this.store.clearTenure();
    this.tenureBook = createTenureBook();
    this.applyTenure();
    this.notify();
  }

  /** Put the imported route counts onto the associate records, keyed by Transporter ID. */
  applyTenure(): void {
    for (const associate of this.associates.rows) {
      associate.tenure = tenureCountFor(this.tenureBook, associate.transporterId);
    }
  }
}
