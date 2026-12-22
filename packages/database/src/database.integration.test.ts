import { randomUUID } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import type { Snapshot } from '@structyra/core';
import { Client } from 'pg';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  createAnalysisQueue,
  createAnalysisStore,
  migrateDatabase,
  startAnalysisWorker,
  type AnalysisStore,
} from './index.js';

const server = process.env['DATABASE_URL'];
if (server === undefined) throw new Error('DATABASE_URL is required');

// A database of its own, so that a running worker never sees these jobs.
const name = `test_${randomUUID().replaceAll('-', '')}`;
const url = Object.assign(new URL(server), { pathname: `/${name}` }).href;
let store: AnalysisStore;

async function onServer(statement: string): Promise<void> {
  const client = new Client({ connectionString: server });
  await client.connect();
  await client.query(statement);
  await client.end();
}

beforeAll(async () => {
  await onServer(`create database ${name}`);
  // The API and the worker start at the same time.
  await Promise.all([migrateDatabase(url), migrateDatabase(url), migrateDatabase(url)]);
  store = createAnalysisStore(url);
});
afterAll(async () => {
  await store.close();
  await onServer(`drop database ${name} with (force)`);
});

const key = (repository: string) => ({
  owner: 'Octo',
  name: repository,
  commitSha: 'a'.repeat(40),
  analyzerVersion: '1',
});

it('keeps one analysis for each commit, whatever the case of the name', async () => {
  const requests = await Promise.all(
    [key('demo'), key('DEMO'), { ...key('demo'), owner: 'octo' }].map((item) =>
      store.request(item),
    ),
  );
  expect(new Set(requests.map(({ id }) => id)).size).toBe(1);
  const other = await store.request({ ...key('demo'), analyzerVersion: '2' });
  expect(other.id).not.toBe(requests[0]?.id);
});

it('stores the result, and starts again only after a failure', async () => {
  const { id } = await store.request(key('life'));
  expect(await store.findSnapshot(id)).toBeUndefined();
  await store.fail(id, 'timeout');
  expect(await store.find(id)).toMatchObject({ status: 'failed', errorCode: 'timeout' });

  const again = await store.request(key('life'));
  expect(again).toMatchObject({ id, status: 'queued' });
  expect(again.errorCode).toBeUndefined();

  const snapshot = { files: [] } as unknown as Snapshot;
  await store.complete(id, snapshot);
  expect((await store.request(key('life'))).status).toBe('ready');
  const stored = await store.findSnapshot(id);
  expect(JSON.parse(gunzipSync(stored ?? '').toString())).toEqual(snapshot);
});

it('runs each job once, reports failures and accepts the same job again', async () => {
  const queue = createAnalysisQueue(url);
  const run = vi.fn((id: string) =>
    id === 'bad' ? Promise.reject(new Error('broken')) : Promise.resolve(),
  );
  const failures: string[] = [];
  await Promise.all([queue.add('good'), queue.add('good'), queue.add('bad')]);
  const stop = await startAnalysisWorker(url, {
    concurrency: 1,
    run,
    onFailure: (id, { message }) => {
      failures.push(`${id}: ${message}`);
      return Promise.resolve();
    },
  });
  await vi.waitFor(() => {
    expect(failures).toEqual(['bad: broken']);
  }, 10_000);
  await queue.add('bad');
  await vi.waitFor(() => {
    expect(failures).toHaveLength(2);
  }, 10_000);
  expect(run.mock.calls.filter(([id]) => id === 'good')).toHaveLength(1);
  await stop();
  await queue.close();
});
