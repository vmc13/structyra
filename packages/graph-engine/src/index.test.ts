import type { Dependency, RepositoryPath } from '@structyra/core';
import { expect, it } from 'vitest';
import { createDependencyIndex } from './index.js';

const path = (value: string): RepositoryPath => value as RepositoryPath;
const link = (from: string, ...targets: string[]): Dependency => ({
  from: path(from),
  specifier: './x',
  status: targets.length > 1 ? 'ambiguous' : targets.length === 1 ? 'verified' : 'external',
  targets: targets.map(path),
  kind: 'import',
  typeOnly: false,
  line: 1,
  rule: 'test',
});

it('counts distinct files and ignores repeated and self references', () => {
  const index = createDependencyIndex([
    link('a', 'b'),
    link('a', 'b'),
    link('a', 'a'),
    link('a'),
    link('c', 'b', 'd'),
  ]);
  expect([index.fanOut(path('a')), index.fanIn(path('a'))]).toEqual([1, 0]);
  expect([index.fanOut(path('c')), index.fanIn(path('b')), index.fanIn(path('d'))]).toEqual([
    2, 2, 1,
  ]);
  expect(index.outgoing(path('a'))).toHaveLength(4);
  expect(index.incoming(path('b'))).toHaveLength(3);
  expect(index.incoming(path('zzz'))).toEqual([]);
});
