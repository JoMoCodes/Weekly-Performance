// Weekly Performance core: the driver list and its file reading, with no Electron code.
//
// This main entry holds only what is safe to load in a browser window: the models and the release
// notes. The file readers (CSV) need Node, so they live in their own entry:
//
//   import { importAssociateData } from '@weekly/core/importers';

export const CORE_NAME = '@weekly/core';

export { RELEASE_NOTES, compareVersions, notesBetween } from './releaseNotes';
export type { ReleaseNote } from './releaseNotes';

export * from './models';
export * from './state';
