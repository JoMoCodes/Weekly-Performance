// The commands behind Associates, driven through the real
// channel handlers on a temporary database with a stand-in for Electron's message bus. Uses only
// the made-up fixture files. Messages are checked by counts and words, never by who is in them.

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AppSnapshot } from '../../shared/snapshot';
import { StateHost } from '../appState';
import type { ChannelEnv, ChannelEvent, IpcLike } from '../channels';
import { DataSource } from '../dataSource';
import { registerAllChannels } from './index';
import type { HandlerContext, Services } from './index';

const fixtures = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..',
  '..',
  'packages',
  'fixtures',
);
const fixture = (...parts: string[]) => path.join(fixtures, ...parts);

const FILES = {
  associates: fixture('associates', 'AssociateData.csv'),
  tenureOld: fixture('tenure', 'Tenured_Workforce_DA_1756800000.csv'),
  tenureNew: fixture('tenure', 'Tenured_Workforce_DA_1756900000.csv'),
};

const TODAY = '2026-09-14';
const OWN = 'file:///app/index.html';
const good: ChannelEvent = { senderFrame: { url: OWN, parent: null } };

interface Reply {
  ok: boolean;
  value?: unknown;
  reason?: string;
  message?: string;
}

let folder: string;
let host: StateHost;
let source: DataSource;
let call: (name: string, input?: unknown) => Promise<Reply>;
let changes = 0;

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'weekly-pages-test-'));
  source = new DataSource({
    dataFolder: path.join(folder, 'data'),
    demoFolder: fixture('performance'),
    tempFolder: folder,
  });
  host = new StateHost(source, () => TODAY);
  source.open(false);
  host.rebuild();

  const handlers = new Map<string, (event: ChannelEvent, input: unknown) => unknown>();
  const ipc: IpcLike = {
    handle: (name, listener) => void handlers.set(name, listener),
    on: (name, listener) => void handlers.set(name, listener),
  };
  changes = 0;
  const context: HandlerContext = {
    get state() {
      return host.state;
    },
    host,
    // The file window is not used: the tests pick by asking for a path directly.
    services: { pickFile: async () => null } as unknown as Services,
    picked: new Set(),
    dropped: new Map(),
    today: host.today,
  };
  const env: ChannelEnv<HandlerContext> = {
    isOwnPage: (url) => url === OWN,
    context: () => context,
    log: () => undefined,
    afterCommand: () => {
      changes += 1;
      host.bump();
    },
  };
  registerAllChannels(ipc, env);
  call = async (name, input) => {
    const handler = handlers.get(name);
    if (!handler) throw new Error(`no handler for ${name}`);
    return (await handler(good, input)) as Reply;
  };
  // Remember a file as chosen in the file window, so the app is willing to read it.
  pick = (file) => void context.picked.add(file);
});

let pick: (file: string) => void;

afterEach(() => {
  source.close();
  rmSync(folder, { recursive: true, force: true });
});

async function snapshot(): Promise<AppSnapshot> {
  const reply = await call('state:snapshot');
  expect(reply.ok).toBe(true);
  return reply.value as AppSnapshot;
}

async function bringIn(kind: string, file: string): Promise<number> {
  pick(file);
  const reply = await call('files:import', { kind, path: file });
  expect(reply.ok, `${kind}: ${JSON.stringify(reply)}`).toBe(true);
  return (reply.value as { rows: number }).rows;
}

describe('Associates commands', () => {
  it('clears the list but keeps the lifetime route counts', async () => {
    await bringIn('associates', FILES.associates);
    pick(FILES.tenureNew);
    const tenure = await call('files:import', { kind: 'tenure', path: FILES.tenureNew });
    expect(tenure.ok).toBe(true);
    const kept = (await snapshot()).tenure.records;
    expect(kept).toBeGreaterThan(0);

    expect(await call('associates:clear')).toEqual({ ok: true, value: null });
    const after = await snapshot();
    expect(after.counts.associates).toBe(0);
    expect(after.tenure.records).toBe(kept);

    // Bringing the list back picks the counts up again.
    await bringIn('associates', FILES.associates);
    expect((await snapshot()).tenure.associatesWithCount).toBeGreaterThan(0);
  });

  it('clears the lifetime route counts and keeps the associate list', async () => {
    await bringIn('associates', FILES.associates);
    pick(FILES.tenureNew);
    await call('files:import', { kind: 'tenure', path: FILES.tenureNew });
    const before = await snapshot();
    expect(before.tenure.records).toBeGreaterThan(0);

    expect(await call('associates:clear-tenure')).toEqual({ ok: true, value: null });
    const after = await snapshot();
    expect(after.tenure.records).toBe(0);
    expect(after.tenure.associatesWithCount).toBe(0);
    expect(after.tenure.sourceFile).toBe('');
    expect(after.counts.associates).toBe(before.counts.associates);
    expect(after.associates.every((view) => view.associate.tenure === null)).toBe(true);
  });

  it('says when an older Tenured Workforce file was brought in after a newer one', async () => {
    await bringIn('associates', FILES.associates);
    pick(FILES.tenureNew);
    const first = await call('files:import', { kind: 'tenure', path: FILES.tenureNew });
    const firstResult = (first.value as { tenure: Record<string, unknown> }).tenure;
    expect(firstResult.older).toBe(false);
    expect(firstResult.keptWeek).toMatch(/^Week \d+, \d{4}$/);
    expect(firstResult.associates).toBe(78);

    pick(FILES.tenureOld);
    const second = await call('files:import', { kind: 'tenure', path: FILES.tenureOld });
    const secondResult = (second.value as { tenure: Record<string, unknown> }).tenure;
    // Whatever the weeks are, the answer matches what is kept: an older file never rolls back.
    const snap = await snapshot();
    expect(secondResult.kept).toBe(snap.tenure.records);
    expect(secondResult.keptWeek).toBe(snap.tenure.weekLabel);
    expect(secondResult.older).toBe(
      secondResult.fileWeek !== secondResult.keptWeek &&
        weekNumber(secondResult.fileWeek as string) < weekNumber(secondResult.keptWeek as string),
    );
    expect(String(secondResult.fileName)).toContain('Tenured_Workforce_DA_');
  });

  it('reads the tenure file only when the person chose it, and passes on the reader’s words', async () => {
    const sneaked = await call('files:import', { kind: 'tenure', path: FILES.tenureNew });
    expect(sneaked).toEqual({ ok: false, reason: 'not-allowed' });

    pick(FILES.associates);
    const wrong = await call('files:import', { kind: 'tenure', path: FILES.associates });
    expect(wrong).toMatchObject({ ok: false, reason: 'refused' });
    expect(String(wrong.message).length).toBeGreaterThan(10);
    expect((await snapshot()).tenure.records).toBe(0);
  });
});

describe('every one of these is a command that tells the pages', () => {
  it('counts as a change, so every page reads the data again', async () => {
    await bringIn('associates', FILES.associates);
    const before = changes;
    await call('associates:clear-tenure');
    await call('associates:clear');
    expect(changes).toBe(before + 2);
    await call('state:snapshot');
    expect(changes).toBe(before + 2);
  });
});

/** "Week 34, 2026" as a number to compare. */
function weekNumber(label: string): number {
  const match = /Week (\d+), (\d+)/.exec(label);
  return match ? Number(match[2]) * 100 + Number(match[1]) : 0;
}
