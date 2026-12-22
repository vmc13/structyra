import { createAnalysisQueue, createAnalysisStore, migrateDatabase } from '@structyra/database';
import { resolveGitHubCommit } from '@structyra/git-integration';
import { z } from 'zod';
import { createApi } from './api.js';

const environment = z
  .object({
    DATABASE_URL: z.string(),
    HOST: z.string().default('127.0.0.1'),
    PORT: z.coerce.number().int().default(3000),
  })
  .parse(process.env);

await migrateDatabase(environment.DATABASE_URL);
const store = createAnalysisStore(environment.DATABASE_URL);
const queue = createAnalysisQueue(environment.DATABASE_URL);
const api = await createApi(
  {
    store,
    queue,
    resolveCommit: (repository, ref) => resolveGitHubCommit(repository, ref, { timeoutMs: 15_000 }),
  },
  { logger: true },
);
await api.listen({ host: environment.HOST, port: environment.PORT });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void api.close().then(() => Promise.all([queue.close(), store.close()]));
  });
}
