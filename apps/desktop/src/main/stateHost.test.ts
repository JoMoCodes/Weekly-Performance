// The day's data held in the main process, driven through the real channel handlers with a
// stand-in for Electron's message bus. Uses only the made-up fixture files.

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AppSnapshot } from '../shared/snapshot';
import { StateHost } from './appState';
import type { ChannelEnv, ChannelEvent, IpcLike } from './channels';
import { DataSource } from './dataSource';
import { registerAllChannels } from './handlers';
import type { HandlerContext, Services } from './handlers';

const fixtures = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '..',
  'packages',
  'fixtures',
);
const fixture = (...parts: string[]) => path.join(fixtures, ...parts);

const TODAY = '2026-09-11';
const OWN = 'file:///app/index.html';
const good: ChannelEvent = { senderFrame: { url: OWN, parent: null } };

interface Rig {
  host: StateHost;
  source: DataSource;
  call: (name: string, input?: unknown) => Promise<{ ok: boolean; [key: string]: unknown }>;
  changes: () => number;
  logs: string[];
  picks: { next: string | null };
  switchTo: (demo: boolean) => void;
}

let folder: string;
let rig: Rig;

function makeRig(): Rig {
  const source = new DataSource({
    dataFolder: path.join(folder, 'data'),
    demoFolder: fixture('performance'),
    tempFolder: folder,
  });
  const host = new StateHost(source, () => TODAY, {
    demoPerformanceFolder: fixture('performance'),
  });
  source.open(false);
  host.rebuild();

  const handlers = new Map<string, (event: ChannelEvent, input: unknown) => unknown>();
  const ipc: IpcLike = {
    handle: (name, listener) => void handlers.set(name, listener),
    on: (name, listener) => void handlers.set(name, listener),
  };
  const picks = { next: null as string | null };
  const logs: string[] = [];
  let changes = 0;
  const services = {
    pickFile: async () => picks.next,
  } as unknown as Services;
  const context: HandlerContext = {
    get state() {
      return host.state;
    },
    host,
    services,
    picked: new Set(),
    dropped: new Map(),
    today: host.today,
  };
  const env: ChannelEnv<HandlerContext> = {
    isOwnPage: (url) => url === OWN,
    context: () => context,
    log: (line) => logs.push(line),
    afterCommand: () => {
      changes += 1;
      host.bump();
    },
  };
  registerAllChannels(ipc, env);

  return {
    host,
    source,
    logs,
    picks,
    changes: () => changes,
    call: async (name, input) => {
      const handler = handlers.get(name);
      if (!handler) throw new Error(`no handler for ${name}`);
      return (await handler(good, input)) as { ok: boolean; [key: string]: unknown };
    },
    switchTo: (demo) => {
      source.open(demo);
      host.rebuild();
    },
  };
}

beforeEach(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'weekly-host-test-'));
  rig = makeRig();
});

afterEach(() => {
  rig.source.close();
  rmSync(folder, { recursive: true, force: true });
});

async function snapshot(): Promise<AppSnapshot> {
  const reply = await rig.call('state:snapshot');
  expect(reply.ok).toBe(true);
  return reply.value as AppSnapshot;
}

/** Every object inside is plain data or a Map, Set or Date: nothing a clone would strip. */
function classInstances(value: unknown, where = 'snapshot', found: string[] = []): string[] {
  if (value === null || typeof value !== 'object') return found;
  if (value instanceof Date) return found;
  if (value instanceof Map) {
    for (const [k, v] of value) {
      classInstances(k, `${where}.key`, found);
      classInstances(v, `${where}.value`, found);
    }
    return found;
  }
  if (value instanceof Set) {
    for (const v of value) classInstances(v, `${where}.item`, found);
    return found;
  }
  const proto = Object.getPrototypeOf(value) as unknown;
  if (!Array.isArray(value) && proto !== Object.prototype && proto !== null) {
    found.push(`${where} is a ${(proto as { constructor?: { name?: string } }).constructor?.name}`);
    return found;
  }
  for (const [key, inner] of Object.entries(value)) classInstances(inner, `${where}.${key}`, found);
  return found;
}

describe('the app’s data in the main process', () => {
  it('starts empty on a new computer', async () => {
    const empty = await snapshot();
    expect(empty.mode).toBe('real');
    expect(empty.associates).toEqual([]);
    expect(empty.counts.associates).toBe(0);
    expect(empty.performance.hasData).toBe(false);
    expect(empty.today).toBe(TODAY);
  });

  it('shows the made-up drivers in demo mode, and drops them when demo mode goes off', async () => {
    rig.switchTo(true);
    await rig.host.perfLoading;
    const demo = await snapshot();
    expect(demo.mode).toBe('demo');
    expect(demo.counts.associates).toBeGreaterThan(0);
    expect(demo.counts.associates).toBe(rig.source.getInfo().counts.associates);
    expect(demo.performance.hasData).toBe(true);

    rig.switchTo(false);
    expect((await snapshot()).associates).toEqual([]);
  }, 30_000);

  it('crosses to the page as plain data: no class instance survives a clone', async () => {
    rig.switchTo(true);
    await rig.host.perfLoading;
    const demo = await snapshot();
    expect(classInstances(demo)).toEqual([]);
    expect(structuredClone(demo)).toEqual(demo);
  }, 30_000);

  it('still crosses cleanly with every kind of file brought in', async () => {
    const steps: Array<[string, string[]]> = [
      ['associates', ['associates', 'AssociateData.csv']],
      ['tenure', ['tenure', 'Tenured_Workforce_DA_1756800000.csv']],
    ];
    for (const [kind, parts] of steps) {
      rig.picks.next = fixture(...parts);
      const picked = await rig.call('files:pick', { kind });
      expect(picked).toEqual({ ok: true, value: { path: rig.picks.next } });
      const done = await rig.call('files:import', { kind, path: rig.picks.next });
      expect(done.ok, `${kind}: ${JSON.stringify(done)}`).toBe(true);
      expect((done.value as { rows: number }).rows).toBeGreaterThan(0);
    }
    const full = await snapshot();
    expect(full.counts.associates).toBeGreaterThan(0);
    expect(full.tenure.records).toBeGreaterThan(0);
    expect(full.tenure.associatesWithCount).toBeGreaterThan(0);
    expect(classInstances(full)).toEqual([]);
    expect(structuredClone(full)).toEqual(full);
    // What was brought in is now saved: a fresh state on the same data sees it.
    rig.source.open(false);
    rig.host.rebuild();
    expect((await snapshot()).counts.associates).toBe(full.counts.associates);
  });
});

describe('the one driver list', () => {
  it('shows the Associates list to the Performance side as soon as it changes, and back', async () => {
    const perf = rig.host.perf;
    expect(perf.data().drivers).toEqual([]);
    rig.picks.next = fixture('associates', 'AssociateData.csv');
    await rig.call('files:pick', { kind: 'associates' });
    const done = await rig.call('files:import', { kind: 'associates', path: rig.picks.next });
    expect(done.ok).toBe(true);
    const counts = (done.value as { associates: { added: number; offboarded: number } }).associates;
    expect(counts.added).toBeGreaterThan(0);
    expect(counts.offboarded).toBe(0);
    // The cached read was let go, so the Performance side sees the list at once.
    const drivers = perf.data().drivers;
    expect(drivers.length).toBe(counts.added);
    expect((await snapshot()).performance.drivers).toBe(counts.added);

    // A scorecard that names someone new (a made-up ID from packages/fixtures/manifest.json that
    // is not on the made-up list) puts them on the Associates list, offboarded, and the
    // day's data reads the list back without being asked.
    const first = drivers[0]!;
    perf.write((store) =>
      store.applyScorecards({
        drivers: [
          { transporterId: first.transporterId, name: 'Someone Else' },
          { transporterId: 'A02V4L9HIELIDL', name: 'Only On A Scorecard' },
        ],
        scorecards: [],
      }),
    );
    perf.driversChanged();
    const after = await snapshot();
    expect(after.counts.associates).toBe(counts.added + 1);
    const added = after.associates.find((a) => a.associate.transporterId === 'A02V4L9HIELIDL');
    expect(added?.associate.status).toBe('OFFBOARDED');
    // The known driver kept the name the list had.
    expect(
      after.associates.find((a) => a.associate.transporterId === first.transporterId)?.associate
        .name,
    ).toBe(first.name);

    // Clearing the list on Associates empties the Performance side's drivers too.
    expect(await rig.call('associates:clear')).toEqual({ ok: true, value: null });
    expect(perf.data().drivers).toEqual([]);
    expect((await snapshot()).performance.drivers).toBe(0);
  });
});

describe('bringing in a file', () => {
  const LIST = fixture('associates', 'AssociateData.csv');
  const TENURE = fixture('tenure', 'Tenured_Workforce_DA_1756800000.csv');

  it('refuses a file nobody picked', async () => {
    const reply = await rig.call('files:import', { kind: 'associates', path: LIST });
    expect(reply).toEqual({ ok: false, reason: 'not-allowed' });
    expect((await snapshot()).counts.associates).toBe(0);
  });

  it('gives back the reader’s own words when it refuses a file, and changes nothing', async () => {
    rig.picks.next = LIST;
    await rig.call('files:pick', { kind: 'tenure' });
    const reply = await rig.call('files:import', { kind: 'tenure', path: LIST });
    expect(reply.ok).toBe(false);
    expect(reply.reason).toBe('refused');
    expect(String(reply.message).length).toBeGreaterThan(10);
    expect((await snapshot()).tenure.records).toBe(0);
    // The words are for the person. The log carries the code only.
    expect(rig.logs.join('\n')).toContain('files:import did not run: refused');
    expect(rig.logs.join('\n')).not.toContain(String(reply.message));
  });

  it('reads a dropped file through its token, once, and never hands back its place', async () => {
    const dropped = await rig.call('files:dropped', {
      page: 'associates',
      kind: 'associates',
      path: LIST,
    });
    expect(dropped.ok).toBe(true);
    const token = (dropped.value as { token: string }).token;
    expect(token).toMatch(/^dropped-[0-9a-f-]+\/AssociateData\.csv$/);
    expect(token).not.toContain(path.dirname(LIST));
    // Dropping changes nothing by itself.
    expect((await snapshot()).counts.associates).toBe(0);
    expect(rig.changes()).toBe(0);

    const done = await rig.call('files:import', { kind: 'associates', path: token });
    expect(done.ok).toBe(true);
    expect((await snapshot()).counts.associates).toBeGreaterThan(0);
    // Good for one import only, and never for the place itself.
    for (const again of [token, LIST]) {
      expect(await rig.call('files:import', { kind: 'associates', path: again })).toEqual({
        ok: false,
        reason: 'not-allowed',
      });
    }
    expect(rig.logs.join('\n')).not.toContain('AssociateData');
  });

  it('refuses a dropped file of the wrong kind in plain words', async () => {
    const pod = fixture('performance', 'pod', 'US-XXXX-XXX1-Week31-2026NA-DA-POD-Details.pdf');
    expect(
      await rig.call('files:dropped', { page: 'associates', kind: 'associates', path: pod }),
    ).toEqual({
      ok: false,
      reason: 'refused',
      message: "That file doesn't look like an associate export. It should end in .csv.",
    });
    // A token from one kind does not bring in another.
    const token = (
      (await rig.call('files:dropped', { page: 'associates', kind: 'tenure', path: TENURE }))
        .value as { token: string }
    ).token;
    expect(await rig.call('files:import', { kind: 'associates', path: token })).toEqual({
      ok: false,
      reason: 'not-allowed',
    });
    expect(rig.logs.join('\n')).not.toContain("doesn't look like");
  });

  it('closing the file window picks nothing', async () => {
    rig.picks.next = null;
    expect(await rig.call('files:pick', { kind: 'associates' })).toEqual({
      ok: true,
      value: { path: null },
    });
  });

  it('refuses a kind that does not exist', async () => {
    expect(await rig.call('files:pick', { kind: 'photos' })).toEqual({
      ok: false,
      reason: 'bad-input',
    });
  });
});

describe('commands', () => {
  it('count as a change, and queries do not', async () => {
    await rig.call('state:snapshot');
    expect(rig.changes()).toBe(0);
    await rig.call('associates:clear-tenure');
    expect(rig.changes()).toBe(1);
  });

  it('says the saved data is not open when it is not', async () => {
    rig.source.close();
    rig.host.rebuild();
    expect(await rig.call('state:snapshot')).toEqual({ ok: false, reason: 'no-data' });
    expect(await rig.call('associates:clear-tenure')).toEqual({
      ok: false,
      reason: 'no-data',
    });
  });
});

describe('column layouts', () => {
  it('start empty, then keep what was set, per table', async () => {
    expect(await rig.call('layout:get', { view: 'associates' })).toEqual({
      ok: true,
      value: { order: [], widths: {} },
    });
    const set = await rig.call('layout:set', {
      view: 'associates',
      order: ['email', 'name'],
      widths: { name: 180 },
    });
    expect(set).toEqual({ ok: true, value: null });
    expect(await rig.call('layout:get', { view: 'associates' })).toEqual({
      ok: true,
      value: { order: ['email', 'name'], widths: { name: 180 } },
    });
    expect((await rig.call('layout:get', { view: 'lifetime-routes' })).value).toEqual({
      order: [],
      widths: {},
    });
  });

  it('survives closing and opening the data again', async () => {
    await rig.call('layout:set', { view: 'associates', order: ['a', 'b'], widths: { b: 90 } });
    rig.source.open(false);
    rig.host.rebuild();
    expect((await rig.call('layout:get', { view: 'associates' })).value).toEqual({
      order: ['a', 'b'],
      widths: { b: 90 },
    });
  });

  it('putting the table back to usual clears it', async () => {
    await rig.call('layout:set', { view: 'associates', order: ['a', 'b'], widths: { b: 90 } });
    await rig.call('layout:set', { view: 'associates', order: [], widths: {} });
    expect((await rig.call('layout:get', { view: 'associates' })).value).toEqual({
      order: [],
      widths: {},
    });
  });

  it('is not a change to the app’s data', async () => {
    await rig.call('layout:set', { view: 'associates', order: ['a'], widths: {} });
    expect(rig.changes()).toBe(0);
  });

  it('refuses a layout of the wrong shape', async () => {
    for (const input of [
      { view: 'associates', order: 'a', widths: {} },
      { view: 'associates', order: [], widths: { a: 'wide' } },
      { view: '', order: [], widths: {} },
      { order: [], widths: {} },
    ]) {
      expect(await rig.call('layout:set', input)).toEqual({ ok: false, reason: 'bad-input' });
    }
  });
});
