/** Takes analyses from the queue, one repository at a time per slot, and stores the result. */
import { tmpdir } from 'node:os';
import { createAnalysisStore, migrateDatabase, startAnalysisWorker } from '@structyra/database';
import { GitError, removeStaleSnapshots } from '@structyra/git-integration';
import { z } from 'zod';
import { analyzeRepository, MAX_ANALYSIS_MS } from './analyze-repository.js';

const environment = z
  .object({
    DATABASE_URL: z.string(),
    WORKER_CONCURRENCY: z.coerce.number().int().min(1).default(2),
  })
  .parse(process.env);

const workDirectory = tmpdir();
await migrateDatabase(environment.DATABASE_URL);
await removeStaleSnapshots(workDirectory, MAX_ANALYSIS_MS);
const store = createAnalysisStore(environment.DATABASE_URL);

const stopWorker = await startAnalysisWorker(environment.DATABASE_URL, {
  concurrency: environment.WORKER_CONCURRENCY,
  async run(id) {
    const analysis = await store.find(id);
    if (analysis === undefined || analysis.status === 'ready') return;
    await store.setStatus(id, 'fetching');
    const snapshot = await analyzeRepository(analysis.repository, analysis.commitSha, {
      workDirectory,
      onFetched: () => store.setStatus(id, 'analysing'),
    });
    await store.complete(id, snapshot);
    console.log(`Finished analysis ${id}`);
  },
  async onFailure(id, error) {
    console.error(`Analysis ${id} failed:`, error);
    await store.fail(id, error instanceof GitError ? error.code : 'analysis-failed');
  },
});
console.log('Worker ready');

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void stopWorker().then(() => store.close());
  });
}
