import { posix as original } from 'node:path';
import { expect, it } from 'vitest';
import { posix } from './node-path.js';

const PATHS = [
  '/repository',
  '/repository/a.ts',
  '/a/b/../c/./d/',
  '/../a',
  '/',
  'a',
  'a/b',
  './a/',
  './',
  '..',
  '../a/..',
  '../../a',
  'a//b',
];

it('answers like Node.js', () => {
  for (const path of PATHS) {
    for (const name of ['normalize', 'dirname', 'basename'] as const) {
      expect([name, path, posix[name](path)]).toEqual([name, path, original[name](path)]);
    }
    for (const other of PATHS) {
      expect(posix.join(path, other)).toBe(original.join(path, other));
      expect(posix.resolve('/repository', path, other)).toBe(
        original.resolve('/repository', path, other),
      );
    }
  }
});
