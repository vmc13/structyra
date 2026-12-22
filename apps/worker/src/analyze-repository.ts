import { isCode, needsContent } from '@structyra/analyzer';
import { parseSnapshot } from '@structyra/contracts';
import type { RepositoryPath, Snapshot } from '@structyra/core';
import {
  GitError,
  withGitHubSnapshot,
  type GitHubRepository,
  type SnapshotLimits,
} from '@structyra/git-integration';
import { startIsolatedAnalyzer } from './isolated-analyzer.js';

/** From docs/product/PRD.md. */
const LIMITS = {
  maxFetchedBytes: 500_000_000,
  maxFileBytes: 1_000_000,
  maxEntries: 100_000,
  timeoutMs: 300_000,
} satisfies SnapshotLimits;
const MAX_CODE_FILES = 20_000;

/** No temporary directory can be in use for longer than this. */
export const MAX_ANALYSIS_MS = LIMITS.timeoutMs * 2;

export interface AnalyzeOptions {
  readonly workDirectory: string;
  /** Called when the repository has been fetched. */
  readonly onFetched?: () => Promise<void>;
}

/** Reads one commit from GitHub and analyses it. Symlinks and submodules are left out. */
export async function analyzeRepository(
  repository: GitHubRepository,
  commitSha: string,
  { workDirectory, onFetched }: AnalyzeOptions,
): Promise<Snapshot> {
  const signal = AbortSignal.timeout(LIMITS.timeoutMs);
  const options = { workDirectory, limits: LIMITS, signal };
  return withGitHubSnapshot(repository, commitSha, options, async (snapshot) => {
    await onFetched?.();
    const files = snapshot.entries.filter(({ kind }) => kind === 'file');
    if (files.filter(({ path }) => isCode(path)).length > MAX_CODE_FILES) {
      throw new GitError('too-many-files', 'The repository has more code files than the limit.');
    }

    // Identical files share one Git object, so each object is read once.
    const pathsByObject = new Map<string, RepositoryPath[]>();
    for (const { path, objectId } of files) {
      if (!needsContent(path)) continue;
      const paths = pathsByObject.get(objectId);
      if (paths === undefined) pathsByObject.set(objectId, [path]);
      else paths.push(path);
    }

    const analyzer = startIsolatedAnalyzer(files.map(({ path }) => path));
    const stop = (): void => {
      analyzer.stop();
    };
    signal.addEventListener('abort', stop);
    try {
      for await (const { objectId, bytes } of snapshot.readBlobs([...pathsByObject.keys()])) {
        for (const path of pathsByObject.get(objectId) ?? []) await analyzer.add(path, bytes);
      }
      const analysis = (await analyzer.finish()) as object;
      return parseSnapshot({ ...analysis, schemaVersion: 2, repository, commitSha });
    } catch (error) {
      if (!signal.aborted) throw error;
      throw new GitError('timeout', 'The analysis took longer than the limit.', { cause: error });
    } finally {
      signal.removeEventListener('abort', stop);
      stop();
    }
  });
}
