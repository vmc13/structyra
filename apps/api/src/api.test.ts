import { gunzipSync, gzipSync } from 'node:zlib';
import type { AnalysisSummary } from '@structyra/contracts';
import { GitError } from '@structyra/git-integration';
import { expect, it, vi } from 'vitest';
import { createApi, type ApiDependencies } from './api.js';

const id = '8f14e45f-ceea-467f-a0e6-1f2d3c4b5a69';
const queued: AnalysisSummary = {
  id,
  repository: { owner: 'octo', name: 'demo' },
  commitSha: 'a'.repeat(40),
  status: 'queued',
};
const ready: AnalysisSummary = { ...queued, status: 'ready' };

async function start(overrides: Partial<ApiDependencies['store']> = {}, resolveCommit = vi.fn()) {
  const add = vi.fn(() => Promise.resolve());
  const store: ApiDependencies['store'] = {
    request: () => Promise.resolve(queued),
    find: () => Promise.resolve(undefined),
    findSnapshot: () => Promise.resolve(undefined),
    ...overrides,
  };
  resolveCommit.mockResolvedValue(queued.commitSha);
  const api = await createApi({ store, queue: { add }, resolveCommit });
  const post = (payload: object) => api.inject({ method: 'POST', url: '/v1/analyses', payload });
  return { api, add, post, resolveCommit };
}

it('queues a new analysis and reuses a finished one', async () => {
  const fresh = await start();
  const response = await fresh.post({ url: 'https://github.com/octo/demo', ref: 'main' });
  expect([response.statusCode, response.json()]).toEqual([202, queued]);
  expect(fresh.resolveCommit).toHaveBeenCalledWith({ owner: 'octo', name: 'demo' }, 'main');
  expect(fresh.add).toHaveBeenCalledWith(id);

  const known = await start({ request: () => Promise.resolve(ready) });
  expect((await known.post({ url: 'https://github.com/octo/demo' })).statusCode).toBe(200);
  expect(known.add).not.toHaveBeenCalled();
});

it.each([
  [{ url: 'http://169.254.169.254/latest/meta-data' }, 400, 'invalid-url'],
  [{ url: 'file:///etc/passwd' }, 400, 'invalid-url'],
  [{ url: 'https://github.com@evil.example/a/b' }, 400, 'invalid-url'],
  [{}, 400, 'invalid-request'],
  [{ url: 'x'.repeat(5000) }, 400, 'invalid-request'],
])('refuses %j without contacting anyone', async (payload, status, code) => {
  const { post, resolveCommit } = await start();
  const response = await post(payload);
  expect([response.statusCode, response.json()]).toEqual([status, { error: { code } }]);
  expect(resolveCommit).not.toHaveBeenCalled();
});

it('reports known problems by code and hides unexpected ones', async () => {
  const { post, resolveCommit } = await start();
  const url = 'https://github.com/octo/demo';
  resolveCommit.mockRejectedValueOnce(new GitError('repository-not-found', 'No.'));
  expect((await post({ url })).json()).toEqual({ error: { code: 'repository-not-found' } });
  resolveCommit.mockRejectedValueOnce(new Error('password=secret'));
  const response = await post({ url });
  expect([response.statusCode, response.body]).toEqual([500, '{"error":{"code":"internal"}}']);
});

it('limits how often one client can request analyses', async () => {
  const { post } = await start();
  const statuses = [];
  for (let index = 0; index < 11; index += 1) {
    statuses.push((await post({ url: 'https://github.com/octo/demo' })).statusCode);
  }
  expect(statuses.filter((status) => status === 202)).toHaveLength(10);
  expect(statuses.at(-1)).toBe(429);
});

it('serves the snapshot compressed, or not when the client cannot read that', async () => {
  const body = '{"files":[]}';
  const { api } = await start({
    find: () => Promise.resolve(ready),
    findSnapshot: () => Promise.resolve(gzipSync(body)),
  });
  const url = `/v1/analyses/${id}/snapshot`;
  const compressed = await api.inject({ url, headers: { 'accept-encoding': 'gzip, br' } });
  expect(compressed.headers['content-encoding']).toBe('gzip');
  expect(gunzipSync(compressed.rawPayload).toString()).toBe(body);
  expect((await api.inject(url)).body).toBe(body);
});

it('answers for analyses that do not exist or are not ready', async () => {
  const { api } = await start({
    find: (wanted) => Promise.resolve(wanted === id ? queued : undefined),
  });
  const codeOf = async (url: string) => (await api.inject(url)).json<unknown>();
  const notFound = { error: { code: 'not-found' } };
  expect(await codeOf('/v1/analyses/not-an-id')).toEqual(notFound);
  expect(await codeOf('/v1/analyses/00000000-0000-4000-8000-000000000000')).toEqual(notFound);
  expect(await codeOf('/elsewhere')).toEqual(notFound);
  expect(await codeOf(`/v1/analyses/${id}/snapshot`)).toEqual({ error: { code: 'not-ready' } });
});

it('streams each change of status and ends with the last one', async () => {
  const statuses = ['queued', 'fetching', 'fetching', 'ready'] as const;
  let call = 0;
  const { api } = await start({
    find: () => Promise.resolve({ ...queued, status: statuses[Math.min(call++, 3)] ?? 'ready' }),
  });
  const { body } = await api.inject(`/v1/analyses/${id}/events`);
  const seen = [...body.matchAll(/"status":"(\w+)"/g)].map(([, status]) => status);
  expect(seen).toEqual(['queued', 'fetching', 'ready']);
});
