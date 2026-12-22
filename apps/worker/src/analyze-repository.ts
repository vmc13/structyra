import { createRepositoryAnalyzer } from '@structyra/analyzer';
import type { RepositoryPath, Snapshot } from '@structyra/core';
import {
  withGitHubSnapshot,
  type GitHubRepository,
  type SnapshotOptions,
} from '@structyra/git-integration';

/** Reads one commit from GitHub and analyses it. Symlinks and submodules are left out. */
export async function analyzeRepository(
  repository: GitHubRepository,
  commitSha: string,
  options: SnapshotOptions,
): Promise<Snapshot> {
  return withGitHubSnapshot(repository, commitSha, options, async (snapshot) => {
    const files = snapshot.entries.filter(({ kind }) => kind === 'file');
    const analyzer = await createRepositoryAnalyzer(files.map(({ path }) => path));

    // Identical files share one Git object, so each object is read once.
    const pathsByObject = new Map<string, RepositoryPath[]>();
    for (const { path, objectId } of files) {
      if (!analyzer.needsContent(path)) continue;
      const paths = pathsByObject.get(objectId);
      if (paths === undefined) pathsByObject.set(objectId, [path]);
      else paths.push(path);
    }
    for await (const { objectId, bytes } of snapshot.readBlobs([...pathsByObject.keys()])) {
      for (const path of pathsByObject.get(objectId) ?? []) analyzer.add(path, bytes);
    }
    return { schemaVersion: 1, repository, commitSha, ...analyzer.finish() };
  });
}
