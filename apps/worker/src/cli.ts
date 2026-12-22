/** Analyses one repository and writes the snapshot the web app opens during development. */
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { GitError, parseGitHubUrl, resolveGitHubCommit } from '@structyra/git-integration';
import { analyzeRepository } from './analyze-repository.js';

const LIMITS = {
  maxFetchedBytes: 500_000_000,
  maxFileBytes: 1_000_000,
  maxEntries: 100_000,
  timeoutMs: 300_000,
};

async function main([url = '', output = 'apps/web/public/local/snapshot.json', ref]: string[]) {
  const repository = parseGitHubUrl(url);
  if (repository === undefined) {
    throw new Error('Usage: pnpm analyze https://github.com/owner/name');
  }
  console.log(`Reading ${repository.owner}/${repository.name} from GitHub`);
  const started = performance.now();
  const commitSha = await resolveGitHubCommit(repository, ref, { timeoutMs: 30_000 });
  const snapshot = await analyzeRepository(repository, commitSha, {
    workDirectory: tmpdir(),
    limits: LIMITS,
  });

  const file = resolve(output);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(snapshot));

  const byStatus = new Map<string, number>();
  for (const { status } of snapshot.dependencies) {
    byStatus.set(status, (byStatus.get(status) ?? 0) + 1);
  }
  console.log(`Commit ${commitSha.slice(0, 7)}, ${String(snapshot.files.length)} code files`);
  console.log('Dependencies:', Object.fromEntries(byStatus));
  console.log(`Done in ${((performance.now() - started) / 1000).toFixed(1)} s: ${file}`);
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  if (error instanceof GitError) console.error(`${error.message} (${error.code})`);
  else console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
