import type { Dependency, RepositoryPath } from '@structyra/core';
import { expect, it } from 'vitest';
import { createDependencyCycles, createDependencyIndex } from './index.js';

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

it('groups files that reach each other and finds the shortest way around', () => {
  const cycles = createDependencyCycles([
    link('a', 'b'),
    link('b', 'c'),
    link('c', 'a'),
    link('c', 'b'),
    link('x', 'y'),
    link('y', 'x'),
    link('outside', 'a'),
    link('a', 'leaf'),
    link('self', 'self'),
  ]);
  expect(cycles.groups).toEqual([
    ['a', 'b', 'c'],
    ['x', 'y'],
  ]);
  const steps = (from: string) =>
    cycles.shortestThrough(path(from)).map((step) => [step.from, ...step.targets]);
  expect(steps('a')).toEqual([
    ['a', 'b'],
    ['b', 'c'],
    ['c', 'a'],
  ]);
  expect(steps('b')).toEqual([
    ['b', 'c'],
    ['c', 'b'],
  ]);
  expect(steps('outside')).toEqual([]);
  expect(cycles.groupOf(path('leaf'))).toBeUndefined();
});

it('leaves type imports and ambiguous targets out of cycles', () => {
  const back = link('b', 'a');
  const groups = (dependency: Dependency) =>
    createDependencyCycles([link('a', 'b'), dependency]).groups.length;
  expect(groups(back)).toBe(1);
  expect(groups({ ...back, typeOnly: true })).toBe(0);
  expect(groups(link('b', 'a', 'c'))).toBe(0);
});

it('prefers a verified reference as evidence', () => {
  const guess: Dependency = { ...link('a', 'b'), status: 'inferred', line: 1 };
  const fact: Dependency = { ...link('a', 'b'), line: 2 };
  const cycles = createDependencyCycles([guess, fact, link('b', 'a')]);
  expect(cycles.shortestThrough(path('a'))[0]?.line).toBe(2);
});

it('survives a chain far longer than the call stack', () => {
  const chain = Array.from({ length: 50_000 }, (_, i) => link(String(i), String(i + 1)));
  const { groups } = createDependencyCycles([...chain, link('50000', '0')]);
  expect(groups[0]).toHaveLength(50_001);
});
