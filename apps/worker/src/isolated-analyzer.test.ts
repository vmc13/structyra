import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RepositoryPath } from '@structyra/core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { startIsolatedAnalyzer } from './isolated-analyzer.js';

const DIST = join(import.meta.dirname, '../dist');
const path = (value: string): RepositoryPath => value as RepositoryPath;

// Inside `dist`, because the process can only read the program itself.
let directory: string;
beforeAll(async () => {
  directory = await mkdtemp(join(DIST, 'test-'));
});
afterAll(async () => {
  await rm(directory, { recursive: true });
});

async function runInstead(source: string) {
  const entry = join(directory, `${String(Math.random()).slice(2)}.mjs`);
  await writeFile(entry, source);
  return startIsolatedAnalyzer([], entry);
}

it('analyses files in another process', async () => {
  const analyzer = startIsolatedAnalyzer(
    [path('a.ts'), path('b.ts')],
    join(DIST, 'analysis-process.js'),
  );
  await analyzer.add(path('a.ts'), Buffer.from("import './b';"));
  await analyzer.add(path('b.ts'), undefined);
  expect(await analyzer.finish()).toMatchObject({
    files: [{ path: 'a.ts' }],
    dependencies: [{ status: 'verified', targets: ['b.ts'] }],
    coverage: { oversizedFiles: 1 },
  });
});

it('cannot write files, start programs, read other files or see the environment', async () => {
  process.env['STRUCTYRA_TEST_SECRET'] = 'secret';
  const analyzer = await runInstead(`
    import { readFileSync, writeFileSync } from 'node:fs';
    import { spawnSync } from 'node:child_process';
    const attempt = (action) => { try { action(); return 'allowed'; } catch (error) { return error.code; } };
    process.on('message', ({ type }) => {
      if (type !== 'finish') return;
      process.send({
        write: attempt(() => writeFileSync(import.meta.dirname + '/escaped', '')),
        spawn: attempt(() => { const { error } = spawnSync(process.execPath, ['-v']); if (error) throw error; }),
        read: attempt(() => readFileSync(import.meta.dirname + '/../../../../package.json')),
        secret: process.env.STRUCTYRA_TEST_SECRET ?? 'hidden',
      }, () => process.disconnect());
    });
  `);
  expect(await analyzer.finish()).toEqual({
    write: 'ERR_ACCESS_DENIED',
    spawn: 'ERR_ACCESS_DENIED',
    read: 'ERR_ACCESS_DENIED',
    secret: 'hidden',
  });
  expect(await readdir(directory)).not.toContain('escaped');
});

it('reports a process that crashes or is stopped', async () => {
  const crashing = await runInstead("process.on('message', () => process.exit(7));");
  await expect(crashing.finish()).rejects.toThrow('ended early (7)');

  const stuck = await runInstead("process.on('message', () => {});");
  const result = stuck.finish();
  setTimeout(() => {
    stuck.stop();
  }, 200);
  await expect(result).rejects.toThrow('ended early');
});
