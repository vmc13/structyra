import { mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseRepositoryPath, type RepositoryPath } from '@structyra/core';
import { GitError } from './git-error.js';
import { abortError, runGit, streamGit, type GitRemote } from './git-process.js';
import type { GitHubRepository } from './github-url.js';

const DIRECTORY_PREFIX = 'structyra-snapshot-';
const COMMIT_SHA = /^[\da-f]{40}$/;
const SIZE_CHECK_INTERVAL_MS = 200;

export interface SnapshotLimits {
  readonly maxFetchedBytes: number;
  readonly maxFileBytes: number;
  readonly maxEntries: number;
  readonly timeoutMs: number;
}

export interface SnapshotOptions {
  /** Existing directory that will hold the temporary object store. */
  readonly workDirectory: string;
  readonly limits: SnapshotLimits;
  readonly signal?: AbortSignal;
}

export interface TreeEntry {
  readonly path: RepositoryPath;
  /** Symlinks and submodules are reported and never followed. */
  readonly kind: 'file' | 'symlink' | 'submodule';
  readonly objectId: string;
}

export interface BlobContent {
  readonly objectId: string;
  /** `undefined` when the file is larger than `maxFileBytes`. */
  readonly bytes: Buffer | undefined;
}

export interface RepositorySnapshot {
  readonly commitSha: string;
  readonly entries: readonly TreeEntry[];
  /** Entries whose path is not valid UTF-8 or is malformed, such as one containing `..`. */
  readonly rejectedPaths: number;
  /** Yields one result per requested object, in order. */
  readBlobs(objectIds: readonly string[]): AsyncGenerator<BlobContent, void, undefined>;
}

function githubRemote({ owner, name }: GitHubRepository): GitRemote {
  return { url: `https://github.com/${owner}/${name}.git`, protocol: 'https' };
}

function deadline(options: SnapshotOptions): AbortSignal {
  const timeout = AbortSignal.timeout(options.limits.timeoutMs);
  return options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
}

function isSafeRef(ref: string): boolean {
  // Follows git-check-ref-format, and also refuses anything that could be read as an option.
  return ref.length <= 255 && !/^[-/]|[\0-\x20\x7f~^:?*[\\]|\.\.|@\{|\/\/|[/.]$/.test(ref);
}

/** Resolves a branch, tag or full SHA, or the default branch, to a commit SHA. */
export async function resolveCommit(
  remote: GitRemote,
  ref: string | undefined,
  signal: AbortSignal,
): Promise<string> {
  if (ref !== undefined && COMMIT_SHA.test(ref)) return ref;
  if (ref !== undefined && (ref === '' || !isSafeRef(ref))) {
    throw new GitError('invalid-ref', 'This is not a valid branch, tag or commit.');
  }

  // The peeled form of an annotated tag (`^{}`) comes first because it names the commit.
  const candidates =
    ref === undefined ? ['HEAD'] : [`refs/heads/${ref}`, `refs/tags/${ref}^{}`, `refs/tags/${ref}`];
  const output = await runGit({
    args: ['ls-remote', '--', remote.url, ...candidates],
    protocol: remote.protocol,
    signal,
  });
  const found = new Map(
    output.split('\n').map((line) => {
      const [sha = '', name = ''] = line.split('\t');
      return [name, sha] as const;
    }),
  );
  const sha = candidates.map((name) => found.get(name)).find((value) => value !== undefined);
  if (sha === undefined || !COMMIT_SHA.test(sha)) {
    throw new GitError('ref-not-found', 'The branch, tag or commit was not found.');
  }
  return sha;
}

async function directorySize(directory: string): Promise<number> {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  const sizes = await Promise.all(
    entries
      .filter((entry) => entry.isFile())
      // Git renames temporary files while we look at them.
      .map((entry) =>
        stat(join(entry.parentPath, entry.name)).then(
          ({ size }) => size,
          () => 0,
        ),
      ),
  );
  return sizes.reduce((total, size) => total + size, 0);
}

async function fetchCommit(
  remote: GitRemote,
  commitSha: string,
  directory: string,
  limits: SnapshotLimits,
  signal: AbortSignal,
): Promise<void> {
  await runGit({ args: ['init', '--quiet', '--bare', '--template=', directory], signal });

  const configPath = join(directory, 'config');
  const pristineConfig = await readFile(configPath);

  const oversized = new AbortController();
  const checkSize = async (): Promise<void> => {
    if ((await directorySize(directory)) > limits.maxFetchedBytes) {
      oversized.abort(new GitError('too-large', 'The repository is larger than the limit.'));
    }
  };
  let checking = false;
  const timer = setInterval(() => {
    if (checking) return;
    checking = true;
    // A failed check is retried on the next tick, and the final check below is awaited.
    void checkSize()
      .catch(() => undefined)
      .finally(() => {
        checking = false;
      });
  }, SIZE_CHECK_INTERVAL_MS);

  try {
    await runGit({
      args: [
        `--git-dir=${directory}`,
        'fetch',
        '--quiet',
        '--depth=1',
        '--no-tags',
        '--no-recurse-submodules',
        '--no-auto-gc',
        '--no-write-fetch-head',
        `--filter=blob:limit=${String(limits.maxFileBytes + 1)}`,
        '--',
        remote.url,
        commitSha,
      ],
      protocol: remote.protocol,
      signal: AbortSignal.any([signal, oversized.signal]),
    });
  } finally {
    clearInterval(timer);
  }
  await checkSize();
  if (oversized.signal.aborted) throw abortError(oversized.signal);

  // A filtered fetch records the remote as a source for missing objects. Forgetting it makes later
  // network access impossible, and lets older Git versions report filtered files as missing.
  await writeFile(configPath, pristineConfig);
}

const ENTRY_KINDS: Readonly<Record<string, TreeEntry['kind']>> = {
  '120000': 'symlink',
  '160000': 'submodule',
};

async function listEntries(
  directory: string,
  commitSha: string,
  maxEntries: number,
  signal: AbortSignal,
): Promise<Pick<RepositorySnapshot, 'entries' | 'rejectedPaths'>> {
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  const entries: TreeEntry[] = [];
  let rejectedPaths = 0;

  const add = (record: Buffer): void => {
    if (entries.length + rejectedPaths >= maxEntries) {
      throw new GitError('too-many-files', 'The repository has more files than the limit.');
    }
    const tab = record.indexOf(0x09);
    const [mode = '', , objectId = ''] = record.toString('latin1', 0, tab).split(' ');
    let path: RepositoryPath | undefined;
    try {
      path = parseRepositoryPath(decoder.decode(record.subarray(tab + 1)));
    } catch {
      path = undefined;
    }
    if (path === undefined) rejectedPaths += 1;
    else entries.push({ path, kind: ENTRY_KINDS[mode] ?? 'file', objectId });
  };

  // Streaming matters: a few kilobytes of nested trees can expand to billions of entries.
  let pending = Buffer.alloc(0);
  const args = [`--git-dir=${directory}`, 'ls-tree', '-r', '-z', '--full-tree', commitSha];
  for await (const chunk of streamGit({ args, signal })) {
    const data = Buffer.concat([pending, chunk]);
    let start = 0;
    for (let end = data.indexOf(0); end !== -1; end = data.indexOf(0, start)) {
      add(data.subarray(start, end));
      start = end + 1;
    }
    pending = data.subarray(start);
  }
  return { entries, rejectedPaths };
}

async function* readBlobs(
  directory: string,
  objectIds: readonly string[],
  maxFileBytes: number,
  signal: AbortSignal,
): AsyncGenerator<BlobContent, void, undefined> {
  if (objectIds.length === 0) return;
  if (!objectIds.every((id) => COMMIT_SHA.test(id))) throw new TypeError('Invalid object id');

  const output = streamGit({
    args: [`--git-dir=${directory}`, 'cat-file', '--batch', '--buffer'],
    input: `${objectIds.join('\n')}\n`,
    signal,
  });

  let header = Buffer.alloc(0);
  let current: { id: string; size: number; received: number; chunks: Buffer[] } | undefined;

  for await (const chunk of output) {
    let data = chunk;
    while (data.length > 0) {
      if (current === undefined) {
        const newline = data.indexOf(0x0a);
        if (newline === -1) {
          header = Buffer.concat([header, data]);
          break;
        }
        const line = Buffer.concat([header, data.subarray(0, newline)]).toString('latin1');
        header = Buffer.alloc(0);
        data = data.subarray(newline + 1);
        const [id = '', type, size] = line.split(' ');
        if (type === 'missing') yield { objectId: id, bytes: undefined };
        else current = { id, size: Number(size), received: 0, chunks: [] };
        continue;
      }

      // Each object is followed by one newline that is not part of it.
      const wanted = current.size + 1 - current.received;
      const part = data.subarray(0, wanted);
      data = data.subarray(wanted);
      current.received += part.length;
      const keep = current.size <= maxFileBytes;
      if (keep) current.chunks.push(part);
      if (current.received === current.size + 1) {
        const bytes = keep ? Buffer.concat(current.chunks).subarray(0, current.size) : undefined;
        yield { objectId: current.id, bytes };
        current = undefined;
      }
    }
  }
}

/**
 * Fetches one commit into a temporary bare object store and removes it when `use` settles.
 * Nothing is checked out: repository paths never become filesystem paths.
 */
export async function withSnapshot<T>(
  remote: GitRemote,
  commitSha: string,
  options: SnapshotOptions,
  use: (snapshot: RepositorySnapshot) => Promise<T>,
): Promise<T> {
  if (!COMMIT_SHA.test(commitSha)) {
    throw new GitError('invalid-ref', 'A full commit SHA is required.');
  }
  const { limits } = options;
  const signal = deadline(options);
  const directory = await mkdtemp(join(options.workDirectory, DIRECTORY_PREFIX));
  try {
    await fetchCommit(remote, commitSha, directory, limits, signal);
    const listing = await listEntries(directory, commitSha, limits.maxEntries, signal);
    return await use({
      commitSha,
      ...listing,
      readBlobs: (objectIds) => readBlobs(directory, objectIds, limits.maxFileBytes, signal),
    });
  } finally {
    await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

export async function resolveGitHubCommit(
  repository: GitHubRepository,
  ref: string | undefined,
  options: { readonly timeoutMs: number },
): Promise<string> {
  return resolveCommit(githubRemote(repository), ref, AbortSignal.timeout(options.timeoutMs));
}

export async function withGitHubSnapshot<T>(
  repository: GitHubRepository,
  commitSha: string,
  options: SnapshotOptions,
  use: (snapshot: RepositorySnapshot) => Promise<T>,
): Promise<T> {
  return withSnapshot(githubRemote(repository), commitSha, options, use);
}

/** Removes stores left by a crashed process. Pass an age longer than any running job. */
export async function removeStaleSnapshots(
  workDirectory: string,
  olderThanMs: number,
): Promise<number> {
  const names = (await readdir(workDirectory)).filter((name) => name.startsWith(DIRECTORY_PREFIX));
  let removed = 0;
  for (const name of names) {
    const directory = join(workDirectory, name);
    const { mtimeMs } = await stat(directory);
    if (Date.now() - mtimeMs <= olderThanMs) continue;
    await rm(directory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    removed += 1;
  }
  return removed;
}
