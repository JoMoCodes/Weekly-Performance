// A long made-up driver list for the table tests: names and IDs from packages/fixtures/
// manifest.json, repeated with a different ID ending until there are enough rows.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { FakeBridgeOptions } from './fakeBridge';
import { associate } from './pageData';

const LIST = resolve(__dirname, '../../../../packages/fixtures/associates/AssociateData.csv');

/** The made-up people on the fixture driver list: [name, Transporter ID]. */
function people(): Array<[string, string]> {
  return readFileSync(LIST, 'utf8')
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(',').map((cell) => cell.replaceAll('"', '').trim()))
    .filter((cells) => cells.length > 2)
    .map((cells) => [cells[0]!, cells[1]!]);
}

export function manyAssociates(rows: number): NonNullable<FakeBridgeOptions['snapshot']> {
  const list = people();
  const associates = Array.from({ length: rows }, (_, index) => {
    const [name, id] = list[index % list.length]!;
    const state = index % 9 === 0 ? 'expired' : index % 7 === 0 ? 'expiring' : 'ok';
    return associate(
      { name, id: `${id}-${index}` },
      {
        associate: {
          idExpiration: state === 'ok' ? '2027-06-30' : '2026-09-20',
          tenure: index % 5 === 0 ? null : (index * 37) % 400,
          email: `driver${index}@example.com`,
        },
        idState: state,
        daysUntilIdExpiry: state === 'ok' ? 292 : 9,
      },
    );
  });
  return {
    associates: associates as never,
    counts: { associates: rows, activeAssociates: rows },
  };
}
