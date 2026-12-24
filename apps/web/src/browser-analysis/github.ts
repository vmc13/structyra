import { needsContent } from '@structyra/analyzer';
import { parseRepositoryPath, type RepositoryPath } from '@structyra/core';
import type { GitHubRepository } from '@structyra/git-integration/github-url';
import { z } from 'zod';

/** Reads public repositories straight from GitHub, which allows every website to do so. */

/** Lower than on the server, because each file is a request and a phone has less memory. */
export const LIMITS = { maxFiles: 3_000, maxBytes: 40_000_000, maxFileBytes: 1_000_000 };
const PARALLEL_REQUESTS = 16;
const COMMIT_SHA = /^[\da-f]{40}$/;

export type ProblemCode =
  | 'invalid-ref'
  | 'repository-not-found'
  | 'repository-moved'
  | 'ref-not-found'
  | 'too-large-for-browser'
  | 'github-limit'
  | 'github-unreachable'
  | 'timeout'
  | 'analysis-failed';

export class GitHubProblem extends Error {
  constructor(readonly code: ProblemCode) {
    super(code);
  }
}

async function request(url: string, accept?: string): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      ...(accept === undefined ? {} : { headers: { accept } }),
    });
  } catch {
    throw new GitHubProblem('github-unreachable');
  }
  if (response.status === 403 || response.status === 429) throw new GitHubProblem('github-limit');
  return response;
}

const api = ({ owner, name }: GitHubRepository, path: string): string =>
  `https://api.github.com/repos/${owner}/${name}/${path}`;

export async function resolveCommit(
  repository: GitHubRepository,
  ref: string | undefined,
): Promise<string> {
  if (ref !== undefined && COMMIT_SHA.test(ref)) return ref;
  const url = api(repository, `commits/${encodeURIComponent(ref ?? 'HEAD')}`);
  const response = await request(url, 'application/vnd.github.sha');
  // GitHub follows old names. The address of the city must not depend on that.
  if (response.redirected) throw new GitHubProblem('repository-moved');
  if (response.status === 404) throw new GitHubProblem('repository-not-found');
  if (response.status === 409 || response.status === 422) throw new GitHubProblem('ref-not-found');
  const sha = (await response.text()).trim();
  if (!response.ok || !COMMIT_SHA.test(sha)) throw new GitHubProblem('github-unreachable');
  return sha;
}

const treeSchema = z.object({
  truncated: z.boolean(),
  tree: z.array(
    z.object({
      path: z.string(),
      mode: z.string(),
      type: z.string(),
      sha: z.string(),
      size: z.number().optional(),
    }),
  ),
});

export interface CommitFiles {
  /** Every file of the commit. Symlinks and submodules are left out. */
  readonly paths: readonly RepositoryPath[];
  /** Files with a content that matters. Equal files are together, because they are read once. */
  readonly wanted: readonly { readonly paths: readonly RepositoryPath[]; readonly size: number }[];
}

export async function listFiles(repository: GitHubRepository, sha: string): Promise<CommitFiles> {
  const response = await request(api(repository, `git/trees/${sha}?recursive=1`));
  if (response.status === 404) throw new GitHubProblem('repository-not-found');
  if (!response.ok) throw new GitHubProblem('github-unreachable');
  const { tree, truncated } = treeSchema.parse(await response.json());
  // Part of the files would give a city that looks complete and is not.
  if (truncated) throw new GitHubProblem('too-large-for-browser');

  const paths: RepositoryPath[] = [];
  const wanted = new Map<string, { paths: RepositoryPath[]; size: number }>();
  for (const { path: raw, mode, type, sha: objectId, size = 0 } of tree) {
    const path = parseRepositoryPath(raw);
    if (type !== 'blob' || mode === '120000' || path === undefined) continue;
    paths.push(path);
    if (!needsContent(path)) continue;
    const same = wanted.get(objectId);
    if (same === undefined) wanted.set(objectId, { paths: [path], size });
    else same.paths.push(path);
  }
  const readable = [...wanted.values()].filter(({ size }) => size <= LIMITS.maxFileBytes);
  const bytes = readable.reduce((sum, { size }) => sum + size, 0);
  if (readable.length > LIMITS.maxFiles || bytes > LIMITS.maxBytes) {
    throw new GitHubProblem('too-large-for-browser');
  }
  return { paths, wanted: [...wanted.values()] };
}

async function readFile(
  { owner, name }: GitHubRepository,
  sha: string,
  path: RepositoryPath,
): Promise<Uint8Array> {
  const encoded = path.split('/').map(encodeURIComponent).join('/');
  const response = await request(
    `https://raw.githubusercontent.com/${owner}/${name}/${sha}/${encoded}`,
  );
  if (!response.ok) throw new GitHubProblem('github-unreachable');
  return new Uint8Array(await response.arrayBuffer());
}

/** Contents in the order of `wanted`, with `undefined` for files that are too large to read. */
export async function readFiles(
  repository: GitHubRepository,
  sha: string,
  wanted: CommitFiles['wanted'],
  onProgress: (done: number) => void,
): Promise<(Uint8Array | undefined)[]> {
  const contents = new Array<Uint8Array | undefined>(wanted.length);
  let next = 0;
  let done = 0;
  const work = async (): Promise<void> => {
    for (let index = next++; index < wanted.length; index = next++) {
      const file = wanted[index];
      const [path] = file?.paths ?? [];
      if (file === undefined || path === undefined) continue;
      if (file.size <= LIMITS.maxFileBytes) contents[index] = await readFile(repository, sha, path);
      done += 1;
      onProgress(done);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_REQUESTS }, work));
  return contents;
}
