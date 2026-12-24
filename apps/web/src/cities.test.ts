import { readdirSync, readFileSync } from 'node:fs';
import { parseSnapshot } from '@structyra/contracts';
import { expect, it } from 'vitest';
import { CITIES, snapshotOf } from './cities.js';

it('has a valid snapshot for every city of the showcase', () => {
  expect(readdirSync('public/cities').sort()).toEqual(CITIES.map(({ id }) => `${id}.json`).sort());
  for (const { id, repository } of CITIES) {
    const snapshot = parseSnapshot(JSON.parse(readFileSync(`public${snapshotOf(id)}`, 'utf8')));
    expect(`${snapshot.repository.owner}/${snapshot.repository.name}`).toBe(repository);
  }
});
