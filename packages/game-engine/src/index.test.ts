import type { Dependency, FileAnalysis, RepositoryPath } from '@structyra/core';
import { createDependencyCycles } from '@structyra/graph-engine';
import { expect, it } from 'vitest';
import { createCase, starsFor, type DetectiveCase, type Mission } from './index.js';

const at = (path: string): RepositoryPath => path as RepositoryPath;
const file = (path: string, codeLines = 10): FileAnalysis => ({
  path: at(path),
  language: 'Python',
  codeLines,
});
const link = (from: string, ...targets: string[]): Dependency => ({
  from: at(from),
  specifier: './x',
  status: targets.length > 1 ? 'ambiguous' : 'verified',
  targets: targets.map(at),
  kind: 'import',
  typeOnly: false,
  line: 1,
  rule: 'test',
});
const open = (files: FileAnalysis[], dependencies: Dependency[]): DetectiveCase =>
  createCase(files, dependencies, createDependencyCycles(dependencies));

// main -> service -> store -> base, and a circle between left and right.
const files = [
  file('base', 20),
  file('left'),
  file('main', 90),
  file('other'),
  file('right'),
  file('service'),
  file('store', 15),
];
const links = [
  link('main', 'service'),
  link('main', 'other'),
  link('main', 'left'),
  link('service', 'store'),
  link('store', 'base'),
  link('left', 'right'),
  link('right', 'left'),
  link('other', 'left'),
];
const game = open(files, links);
const mission = (kind: Mission['kind'], from = game): Mission => {
  const wanted = from.missions.find((candidate) => candidate.kind === kind);
  if (wanted === undefined) throw new Error(`No mission of kind ${kind}`);
  return wanted;
};
const kinds = ({ missions }: DetectiveCase) => missions.map(({ kind }) => kind);

it('asks about facts of the repository', () => {
  expect(game.missions).toEqual([
    { kind: 'tallest', answers: ['main'], needed: 1 },
    { kind: 'landmark', answers: ['left'], needed: 1 },
    { kind: 'bridge', origin: 'main', destination: 'store', answers: ['service'], needed: 1 },
    { kind: 'impact', origin: 'base', answers: ['main', 'service', 'store'], needed: 3 },
    { kind: 'cycle', answers: ['left', 'right'], needed: 2 },
  ]);
  expect(open(files, links).missions).toEqual(game.missions);
});

it('leaves out questions that an ambiguous reference could change', () => {
  // `right` could have as many users as `left`.
  expect(kinds(open(files, [...links, link('service', 'right', 'other')]))).toContain('landmark');
  expect(
    kinds(
      open(files, [...links, link('service', 'right', 'other'), link('store', 'right', 'base')]),
    ),
  ).not.toContain('landmark');
  // `other` would join the files that depend on `base`.
  const impact = open(files, [...links, link('other', 'base', 'store')]).missions.find(
    ({ kind }) => kind === 'impact',
  );
  expect(impact).not.toMatchObject({ origin: 'base' });
  // `main` could use `store` directly, or reach it through `other`.
  for (const doubt of [link('main', 'store', 'right'), link('other', 'store', 'base')]) {
    const bridge = open(files, [...links, doubt]).missions.find(({ kind }) => kind === 'bridge');
    expect(bridge).not.toMatchObject({ destination: 'store' });
  }
});

it('has no missions for a handful of files', () => {
  expect(open(files.slice(0, 4), links).missions).toEqual([]);
  expect(kinds(open(files, []))).toEqual(['tallest']);
});

it('accepts only the file between the two, and proves both links', () => {
  const bridge = mission('bridge');
  for (const wrong of ['other', 'store', 'main']) {
    expect(game.answer(bridge, [], at(wrong)).isRight).toBe(false);
  }
  expect(game.answer(bridge, [], at('service'))).toEqual({
    found: ['service'],
    isRight: true,
    isSolved: true,
  });
  expect(game.evidence(bridge, [at('service')]).map(({ from }) => from)).toEqual([
    'main',
    'service',
  ]);
});

it('counts each file once and proves every one', () => {
  const impact = mission('impact');
  const once = game.answer(impact, [], at('main')).found;
  expect(game.answer(impact, once, at('main'))).toEqual({
    found: ['main'],
    isRight: true,
    isSolved: false,
  });
  expect(game.answer(impact, [at('main'), at('service')], at('store')).isSolved).toBe(true);
  expect(game.evidence(impact, []).map(({ from }) => from)).toEqual(['store', 'service', 'main']);
  expect(game.evidence(mission('landmark'), [at('left')])).toHaveLength(3);
});

it('wants both files from the same circle', () => {
  const two = open(files, [...links, link('base', 'store')]);
  const cycle = mission('cycle', two);
  expect(two.answer(cycle, [at('left')], at('base')).isRight).toBe(false);
  expect(two.answer(cycle, [at('left')], at('right')).isSolved).toBe(true);
  expect(two.nextAnswer(cycle, [at('store')])).toBe('base');
});

it('gives nothing for trying every building', () => {
  expect(starsFor(0, 0)).toBe(3);
  expect(starsFor(2, 0)).toBe(1);
  expect(starsFor(0, files.length - 1)).toBe(0);
});
