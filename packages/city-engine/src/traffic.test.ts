import type { Dependency, FileAnalysis } from '@structyra/core';
import { expect, it } from 'vitest';
import { createCity } from './create-city.js';
import { createTraffic } from './traffic.js';

const file = (path: string, symbols = 0): FileAnalysis =>
  ({
    path,
    language: 'TypeScript',
    codeLines: 10,
    syntax: { complexity: 1, hasErrors: false, symbols: Array(symbols).fill({}) },
  }) as unknown as FileAnalysis;
const uses = (from: string, ...targets: string[]): Dependency =>
  ({ from, targets }) as unknown as Dependency;

const files = [
  file('index.ts'),
  file('a/one.ts', 11),
  file('a/deep/two.ts'),
  file('b/three.ts', 500),
];
const city = createCity(files);
const traffic = (dependencies: Dependency[]) =>
  Object.fromEntries(
    createTraffic(city, files, dependencies).map(({ street, cars, crossings, people }) => [
      `${street.surrounds} ${street.path}`,
      { cars, crossings, people },
    ]),
  );

it('counts a dependency at every block edge that it crosses', () => {
  const result = traffic([uses('a/deep/two.ts', 'b/three.ts'), uses('a/one.ts', 'a/deep/two.ts')]);
  // The files of `b` have no street of their own, so its people walk around the whole directory.
  expect(result).toEqual({
    'files ': { cars: 0, crossings: 0, people: 0 },
    'directory a': { cars: 1, crossings: 1, people: 0 },
    'files a': { cars: 1, crossings: 1, people: 2 },
    'directory a/deep': { cars: 1, crossings: 2, people: 0 },
    'directory b': { cars: 1, crossings: 1, people: 6 },
  });
});

it('ignores dependencies that are not located, and limits the cars', () => {
  const guesses = [uses('a/one.ts', 'b/three.ts', 'index.ts'), uses('a/one.ts')];
  expect(traffic(guesses)['directory a']?.cars).toBe(0);
  const many = Array(1000).fill(uses('a/one.ts', 'b/three.ts')) as Dependency[];
  expect(traffic(many)['directory a']).toEqual({ cars: 6, crossings: 1000, people: 0 });
});
