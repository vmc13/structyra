import { describe, expect, it } from 'vitest';
import { compareCodeUnits, parseRepositoryPath } from './index.js';

describe('parseRepositoryPath', () => {
  it.each(['a.ts', 'src/a b/ç.ts', '...', 'src/..hidden', 'odd\\name.ts'])('accepts %j', (path) => {
    expect(parseRepositoryPath(path)).toBe(path);
  });

  it.each(['', '/etc/passwd', '../a', 'src/../../a', './a', 'src//a', 'src/', 'a\0b'])(
    'rejects %j',
    (path) => {
      expect(parseRepositoryPath(path)).toBeUndefined();
    },
  );
});

describe('compareCodeUnits', () => {
  it('orders by code unit, independent of locale and input order', () => {
    const expected = ['B', 'a', 'a', 'z', 'ä'];
    expect(['ä', 'a', 'z', 'B', 'a'].sort(compareCodeUnits)).toEqual(expected);
    expect([...expected].reverse().sort(compareCodeUnits)).toEqual(expected);
  });
});
