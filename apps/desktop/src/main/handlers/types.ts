import type { AppState, IsoDate } from '@weekly/core';
import type { AppSettings, SettingsPatch } from '../../shared/settings';
import type {
  AnyDef,
  CommandDef,
  EventDef,
  QueryDef,
  SignalDef,
} from '../../shared/channels/define';
import type { FileKind } from '../../shared/channels/files';
import type { DataSourceInfo, OpenFolderResult, UpdateStatus } from '../../shared/shell';
import type { PageId, WindowTarget } from '../../shared/windows';
import type { StateHost } from '../appState';
import type { DroppedFiles } from '../fileDrop';
import type { OldWpaData } from '../performance/oldWpaData';
import type { PerfService } from '../performance/service';
import type { CallHandler, SignalHandler } from '../channels';

/** The parts of the app that need Electron or the computer. `main.ts` builds the real one. */
export interface Services {
  version(): string;
  rendererReady(version: string): void;
  getSettings(): AppSettings;
  /** Merges the valid fields, saves, and swaps the data if demo mode changed. */
  setSettings(patch: SettingsPatch): AppSettings;
  openDataFolder(): Promise<OpenFolderResult>;
  /** Opens an allowed web page in the computer's browser. Whether it opened. */
  openLink(url: string): Promise<boolean>;
  dataSourceInfo(): DataSourceInfo;
  /** Opens a page-only window on this page and tab, or brings the one already open to the front. */
  openWindow(target: WindowTarget): void;
  /** Shows this page in the main window and brings it to the front. */
  showPage(page: PageId): void;
  updates: {
    status(): UpdateStatus;
    check(): UpdateStatus | Promise<UpdateStatus>;
    install(): void;
  };
  /** Shows the file window for this kind of file. The chosen path, or null if none. */
  pickFile(kind: FileKind): Promise<string | null>;
  /** The weekly performance side: folders, imports, reports, email (main/performance/). */
  performance: PerfService;
  /** Finding and bringing over the old Weekly Performance App's saved data. */
  oldWpaData: Pick<OldWpaData, 'find' | 'pick' | 'run'>;
}

/** What every handler is given besides its input. */
export interface HandlerContext {
  /** The driver list. Refuses with "no-data" if the saved data could not be opened. */
  readonly state: AppState;
  readonly host: StateHost;
  readonly services: Services;
  /** Files the person chose in the file window this run. `files:import` reads only these. */
  readonly picked: Set<string>;
  /** Files dropped on a page this run that passed the check, by token. Read once each. */
  readonly dropped: DroppedFiles;
  today(): IsoDate;
}

/** The handlers one area must provide: one per query, command and signal it declares. */
export type HandlersFor<Defs extends readonly AnyDef[]> = {
  [D in Defs[number] as D extends EventDef ? never : D['name']]: D extends QueryDef | CommandDef
    ? CallHandler<D, HandlerContext>
    : D extends SignalDef
      ? SignalHandler<D, HandlerContext>
      : never;
};
