import type { FileKind, filesChannels } from '../../shared/channels/files';
import { ChannelRefusal } from '../channels';
import { checkDroppedFile, rememberDrop } from '../fileDrop';
import { importFile } from '../importFiles';
import type { HandlerContext, HandlersFor } from './types';

const MAX_REMEMBERED_PICKS = 50;

/**
 * The place of a file the person chose in the file window, or dropped on a page: only those are
 * ever read, and a page cannot name any other. A dropped file's token is good for one import.
 */
function takeChosenFile(ctx: HandlerContext, kind: FileKind, path: string): string {
  const dropped = ctx.dropped.get(path);
  if (dropped !== undefined) {
    ctx.dropped.delete(path);
    if (dropped.kind !== kind) throw new ChannelRefusal('not-allowed');
    return dropped.path;
  }
  if (!ctx.picked.has(path)) throw new ChannelRefusal('not-allowed');
  return path;
}

export const filesHandlers: HandlersFor<typeof filesChannels> = {
  'files:pick': async ({ kind }, ctx) => {
    const path = await ctx.services.pickFile(kind);
    if (path !== null) {
      if (ctx.picked.size >= MAX_REMEMBERED_PICKS) ctx.picked.clear();
      ctx.picked.add(path);
    }
    return { path };
  },
  'files:import': ({ kind, path }, ctx) =>
    importFile(ctx.state, kind, takeChosenFile(ctx, kind, path)),
  'files:dropped': ({ page, kind, path }, ctx) => {
    const check = checkDroppedFile(page, kind, path);
    if (!check.ok) {
      throw check.reason === 'refused'
        ? new ChannelRefusal('refused', check.message)
        : new ChannelRefusal('not-allowed');
    }
    return { token: rememberDrop(ctx.dropped, kind, path) };
  },
};
