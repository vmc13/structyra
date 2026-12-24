import { afterEach, expect, it, vi } from 'vitest';
import { GitHubProblem, listFiles, readFiles, resolveCommit } from './github.js';
import { pathOfRepository, requestOfPath } from './index.js';

const repository = { owner: 'octo', name: 'demo' };
const sha = 'a'.repeat(40);
const answerWith = (body: BodyInit, init?: ResponseInit) => {
  const fetch = vi.fn<(url: string) => Promise<Response>>(() =>
    Promise.resolve(new Response(body, init)),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
};
const file = (path: string, objectId = path, more = {}) => ({
  path,
  mode: '100644',
  type: 'blob',
  sha: objectId,
  size: 10,
  ...more,
});
const answerTree = (tree: object[], truncated = false) =>
  answerWith(JSON.stringify({ tree, truncated }));

afterEach(() => {
  vi.unstubAllGlobals();
});

it('turns an address into a page and back', () => {
  expect(pathOfRepository('https://github.com/octo/demo.git', 'a b')).toBe(
    '/github/octo/demo?ref=a+b',
  );
  expect(pathOfRepository('https://example.com/octo/demo')).toBeUndefined();
  expect(requestOfPath('/github/octo/demo', '?ref=a+b')).toEqual({ repository, ref: 'a b' });
  expect(requestOfPath(`/github/octo/demo/${sha}`, '')).toEqual({ repository, ref: sha });
  expect(requestOfPath('/github/octo/..', '')).toBeUndefined();
  expect(requestOfPath('/', '')).toBeUndefined();
});

it('explains why a commit was not found', async () => {
  const cases = [
    [404, 'repository-not-found'],
    [422, 'ref-not-found'],
    [403, 'github-limit'],
    [500, 'github-unreachable'],
  ] as const;
  for (const [status, code] of cases) {
    answerWith('{}', { status });
    await expect(resolveCommit(repository, 'main')).rejects.toEqual(new GitHubProblem(code));
  }
  answerWith(sha);
  expect(await resolveCommit(repository, undefined)).toBe(sha);
});

it('lists files without symlinks, submodules and invalid paths, and joins equal files', async () => {
  answerTree([
    file('a.ts', '1'),
    file('b.ts', '1'),
    file('link.ts', '2', { mode: '120000' }),
    file('module', '3', { type: 'commit' }),
    file('src', '4', { type: 'tree' }),
    file('../c.ts', '5'),
    file('photo.png', '6'),
  ]);
  expect(await listFiles(repository, sha)).toEqual({
    paths: ['a.ts', 'b.ts', 'photo.png'],
    wanted: [{ paths: ['a.ts', 'b.ts'], size: 10 }],
  });
});

it('refuses a list that is incomplete or too large', async () => {
  const problem = new GitHubProblem('too-large-for-browser');
  answerTree([file('a.ts')], true);
  await expect(listFiles(repository, sha)).rejects.toEqual(problem);
  answerTree(Array.from({ length: 3_001 }, (_, index) => file(`${String(index)}.ts`)));
  await expect(listFiles(repository, sha)).rejects.toEqual(problem);
});

it('reads each file once, in order, and skips the ones over the limit', async () => {
  const fetch = answerWith('');
  fetch.mockImplementation((url) => Promise.resolve(new Response(url)));
  answerTree([file('#1.ts'), file('big.ts', 'big', { size: 1_000_001 }), file('z.ts')]);
  const { wanted } = await listFiles(repository, sha);
  vi.stubGlobal('fetch', fetch);
  const progress = vi.fn();
  const contents = await readFiles(repository, sha, wanted, progress);
  const root = `https://raw.githubusercontent.com/octo/demo/${sha}`;
  expect(contents.map((bytes) => bytes && new TextDecoder().decode(bytes))).toEqual([
    `${root}/%231.ts`,
    undefined,
    `${root}/z.ts`,
  ]);
  expect(progress).toHaveBeenLastCalledWith(3);
});
