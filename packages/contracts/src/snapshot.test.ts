import { describe, expect, it } from 'vitest';
import { parseSnapshot } from './index.js';

const valid = {
  schemaVersion: 1,
  repository: { owner: 'o', name: 'n' },
  commitSha: 'a'.repeat(40),
  analyzerVersion: '1',
  files: [{ path: 'src/a.ts', language: 'TypeScript', codeLines: 3 }],
  dependencies: [],
  coverage: { unparsedFiles: 0, nonCodeFiles: 0, oversizedFiles: 0, computedImports: 0 },
};

describe('parseSnapshot', () => {
  it('returns valid data unchanged', () => {
    expect(parseSnapshot(valid)).toEqual(valid);
  });

  it.each([
    { ...valid, schemaVersion: 2 },
    { ...valid, commitSha: 'main' },
    { ...valid, files: [{ ...valid.files[0], path: '../escape.ts' }] },
    { ...valid, files: [{ ...valid.files[0], codeLines: -1 }] },
  ])('rejects invalid data (%#)', (data) => {
    expect(() => parseSnapshot(data)).toThrow();
  });
});
