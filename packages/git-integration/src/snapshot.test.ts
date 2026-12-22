import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { GitRemote } from './git-process.js';
import {
  removeStaleSnapshots,
  resolveCommit,
  withSnapshot,
  type RepositorySnapshot,
  type SnapshotLimits,
} from './snapshot.js';

const LIMITS: SnapshotLimits = {
  maxFetchedBytes: 10_000_000,
  maxFileBytes: 1_000,
  maxEntries: 100,
  timeoutMs: 20_000,
};

let root: string;
let origin: string;
let work: string;
let remote: GitRemote;

/** Builds hostile objects directly, because a normal `git add` refuses most of them. */
function git(args: string[], input: string | Buffer = ''): string {
  const identity = { NAME: 'fixture', EMAIL: 'fixture@example.test', DATE: '2026-01-01T00:00:00Z' };
  const env = Object.fromEntries(
    Object.entries(identity).flatMap(([key, value]) => [
      [`GIT_AUTHOR_${key}`, value],
      [`GIT_COMMITTER_${key}`, value],
    ]),
  );
  return execFileSync('git', [`--git-dir=${origin}`, ...args], {
    input,
    env: { ...process.env, ...env },
  })
    .toString()
    .trim();
}

const blob = (content: string | Buffer): string => git(['hash-object', '-w', '--stdin'], content);

function tree(entries: [mode: string, name: string | Buffer, objectId: string][]): string {
  const raw = entries.map(([mode, name, objectId]) =>
    Buffer.concat([
      Buffer.from(`${mode} `),
      Buffer.from(name),
      Buffer.from([0]),
      Buffer.from(objectId, 'hex'),
    ]),
  );
  return git(['hash-object', '-w', '-t', 'tree', '--literally', '--stdin'], Buffer.concat(raw));
}

function commit(treeId: string): string {
  const sha = git(['commit-tree', treeId, '-m', 'fixture']);
  git(['update-ref', 'refs/heads/main', sha]);
  return sha;
}

const open = <T>(
  sha: string,
  use: (snapshot: RepositorySnapshot) => Promise<T>,
  limits: Partial<SnapshotLimits> = {},
): Promise<T> =>
  withSnapshot(remote, sha, { workDirectory: work, limits: { ...LIMITS, ...limits } }, use);

const listing = (snapshot: RepositorySnapshot): Promise<RepositorySnapshot> =>
  Promise.resolve(snapshot);

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'structyra-test-'));
  origin = join(root, 'origin.git');
  work = mkdtempSync(join(root, 'work-'));
  execFileSync('git', ['init', '--quiet', '--bare', '--initial-branch=main', origin]);
  git(['config', 'uploadpack.allowFilter', 'true']);
  git(['config', 'uploadpack.allowAnySHA1InWant', 'true']);
  remote = { url: pathToFileURL(origin).href, protocol: 'file' };
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

describe('withSnapshot', () => {
  it('lists files and reads exact bytes, in request order', async () => {
    const binary = Buffer.from([0, 10, 13, 255, 10]);
    const ids = [blob('const a = 1;\n'), blob(binary), blob('')];
    const src = tree([['100644', 'ç b.ts', ids[0] ?? '']]);
    const sha = commit(
      tree([
        ['100644', 'bin', ids[1] ?? ''],
        ['100644', 'empty', ids[2] ?? ''],
        ['40000', 'src', src],
      ]),
    );

    await open(sha, async (snapshot) => {
      expect(snapshot.entries.map(({ path }) => path)).toEqual(['bin', 'empty', 'src/ç b.ts']);
      const contents = await Array.fromAsync(snapshot.readBlobs(ids), ({ bytes }) => bytes);
      expect(contents).toEqual([Buffer.from('const a = 1;\n'), binary, Buffer.alloc(0)]);
    });
    expect(readdirSync(work)).toEqual([]);
  });

  it('reports files over the limit without their content', async () => {
    const atLimit = blob(Buffer.alloc(1_000, 'a'));
    const over = blob(Buffer.alloc(1_001, 'b'));
    const sha = commit(
      tree([
        ['100644', 'a', atLimit],
        ['100644', 'b', over],
      ]),
    );
    const sizes = await open(sha, (snapshot) =>
      Array.fromAsync(snapshot.readBlobs([atLimit, over]), ({ bytes }) => bytes?.length),
    );
    expect(sizes).toEqual([1_000, undefined]);
  });

  it('drops oversized files even when the server ignores the filter', async () => {
    git(['config', 'uploadpack.allowFilter', 'false']);
    const over = blob(Buffer.alloc(200_000, 'b'));
    const small = blob('ok');
    const sha = commit(
      tree([
        ['100644', 'a', over],
        ['100644', 'b', small],
      ]),
    );
    const contents = await open(sha, (snapshot) =>
      Array.fromAsync(snapshot.readBlobs([over, small]), ({ bytes }) => bytes?.toString()),
    );
    expect(contents).toEqual([undefined, 'ok']);
  });

  it('never follows symlinks or submodules and rejects malformed paths', async () => {
    const id = blob('x');
    const outside = tree([['100644', 'escaped', id]]);
    const sha = commit(
      tree([
        ['40000', '..', outside],
        ['100644', Buffer.from([0xff, 0xfe]), id],
        ['120000', 'link', blob('/etc/passwd')],
        ['160000', 'module', 'a'.repeat(40)],
        ['100644', 'ok.ts', id],
      ]),
    );
    const snapshot = await open(sha, listing);
    expect(snapshot.entries.map(({ path, kind }) => [path, kind])).toEqual([
      ['link', 'symlink'],
      ['module', 'submodule'],
      ['ok.ts', 'file'],
    ]);
    expect(snapshot.rejectedPaths).toBe(2);
    expect(existsSync(join(work, 'escaped'))).toBe(false);
  });

  it('runs no hook, even when the environment configures one', async () => {
    const marker = join(root, 'executed');
    const hooks = mkdtempSync(join(root, 'hooks-'));
    for (const name of ['post-checkout', 'reference-transaction', 'post-merge']) {
      writeFileSync(join(hooks, name), `#!/bin/sh\necho x > "${marker.replaceAll('\\', '/')}"\n`, {
        mode: 0o755,
      });
    }
    const config = join(root, 'gitconfig');
    writeFileSync(config, `[core]\n\thooksPath = ${hooks.replaceAll('\\', '/')}\n`);
    const sha = commit(tree([['100644', 'a', blob('x')]]));

    // Prove the hook would fire without our isolation, so this test cannot pass by accident.
    const env = { ...process.env, GIT_CONFIG_GLOBAL: config };
    execFileSync('git', [`--git-dir=${origin}`, 'update-ref', 'refs/heads/probe', sha], { env });
    expect(existsSync(marker)).toBe(true);
    rmSync(marker);

    const previous = process.env['GIT_CONFIG_GLOBAL'];
    process.env['GIT_CONFIG_GLOBAL'] = config;
    try {
      await open(sha, listing);
    } finally {
      if (previous === undefined) delete process.env['GIT_CONFIG_GLOBAL'];
      else process.env['GIT_CONFIG_GLOBAL'] = previous;
    }
    expect(existsSync(marker)).toBe(false);
  });

  it('stops at the entry limit on a tree that expands to ten billion files', async () => {
    let id = blob('x');
    for (let depth = 0; depth < 10; depth += 1) {
      const mode = depth === 0 ? '100644' : '40000';
      const child = id;
      id = tree(Array.from({ length: 10 }, (_, index) => [mode, String(index), child]));
    }
    await expect(open(commit(id), listing)).rejects.toMatchObject({ code: 'too-many-files' });
    expect(readdirSync(work)).toEqual([]);
  });

  it('rejects a repository over the size limit', async () => {
    const sha = commit(tree([['100644', 'big', blob(randomBytes(200_000))]]));
    await expect(
      open(sha, listing, { maxFileBytes: 1_000_000, maxFetchedBytes: 100_000 }),
    ).rejects.toMatchObject({ code: 'too-large' });
    expect(readdirSync(work)).toEqual([]);
  });

  it('cleans up after a timeout, a cancellation and a failing consumer', async () => {
    const sha = commit(tree([['100644', 'a', blob('x')]]));
    await expect(open(sha, listing, { timeoutMs: 1 })).rejects.toMatchObject({ code: 'timeout' });

    const options = { workDirectory: work, limits: LIMITS, signal: AbortSignal.abort() };
    await expect(withSnapshot(remote, sha, options, listing)).rejects.toMatchObject({
      code: 'cancelled',
    });

    const failure = new Error('consumer failed');
    await expect(open(sha, () => Promise.reject(failure))).rejects.toBe(failure);
    expect(readdirSync(work)).toEqual([]);
  });

  it('reports a commit that does not exist', async () => {
    commit(tree([['100644', 'a', blob('x')]]));
    await expect(open('b'.repeat(40), listing)).rejects.toMatchObject({ code: 'ref-not-found' });
  });

  it('refuses a protocol that was not explicitly allowed', async () => {
    const sha = commit(tree([['100644', 'a', blob('x')]]));
    remote = { ...remote, protocol: 'https' };
    await expect(open(sha, listing)).rejects.toMatchObject({ code: 'git-failed' });
  });
});

describe('resolveCommit', () => {
  const resolve = (ref?: string): Promise<string> =>
    resolveCommit(remote, ref, AbortSignal.timeout(20_000));

  it('resolves the default branch, branches, SHAs and annotated tags', async () => {
    const sha = commit(tree([['100644', 'a', blob('x')]]));
    git(['tag', '-a', 'v1', '-m', 'release', sha]);
    git(['update-ref', 'refs/heads/feature/x', sha]);
    expect(await Promise.all([undefined, 'main', 'feature/x', 'v1', sha].map(resolve))).toEqual(
      Array(5).fill(sha),
    );
  });

  it.each(['', '--upload-pack=touch x', '-x', 'a b', 'a..b', 'a:b', 'a*', 'a\nb', 'a^{}'])(
    'refuses the ref %j',
    async (ref) => {
      await expect(resolve(ref)).rejects.toMatchObject({ code: 'invalid-ref' });
    },
  );

  it('reports unknown refs and repositories', async () => {
    commit(tree([['100644', 'a', blob('x')]]));
    await expect(resolve('nope')).rejects.toMatchObject({ code: 'ref-not-found' });
    remote = { url: `${remote.url}-missing`, protocol: 'file' };
    await expect(resolve()).rejects.toMatchObject({ code: 'repository-not-found' });
  });
});

describe('removeStaleSnapshots', () => {
  it('removes only old snapshot directories', async () => {
    const stale = mkdtempSync(join(work, 'structyra-snapshot-'));
    const running = mkdtempSync(join(work, 'structyra-snapshot-'));
    const unrelated = mkdtempSync(join(work, 'other-'));
    const old = new Date(Date.now() - 3_600_000);
    utimesSync(stale, old, old);
    utimesSync(unrelated, old, old);

    expect(await removeStaleSnapshots(work, 60_000)).toBe(1);
    expect([stale, running, unrelated].map((path) => existsSync(path))).toEqual([
      false,
      true,
      true,
    ]);
  });
});
