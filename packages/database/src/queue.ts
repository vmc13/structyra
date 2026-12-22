import { createPostgresBackend, Queue, Worker } from 'bullmq';

/** The only file that knows which queue Structyra uses (ADR 0004). */
const NAME = 'analyses';

interface Job {
  readonly analysisId: string;
}

export interface AnalysisQueue {
  /** Adding an analysis that is already waiting or running does nothing. */
  add(analysisId: string): Promise<void>;
  close(): Promise<void>;
}

const logError = (error: Error): void => {
  console.error('Queue error:', error.message);
};

export function createAnalysisQueue(connectionString: string): AnalysisQueue {
  const queue = new Queue(NAME, { connection: { connectionString } }, createPostgresBackend);
  queue.on('error', logError);
  return {
    async add(analysisId) {
      await queue.add('analyse', { analysisId }, { jobId: analysisId, removeOnComplete: true });
    },
    close: () => queue.close(),
  };
}

export interface WorkerOptions {
  readonly concurrency: number;
  readonly run: (analysisId: string) => Promise<void>;
  /** Also called for a job that kept losing its worker, so `run` cannot report this itself. */
  readonly onFailure: (analysisId: string, error: Error) => Promise<void>;
}

/** Resolves to a function that waits for the running jobs and then stops. */
export async function startAnalysisWorker(
  connectionString: string,
  { concurrency, run, onFailure }: WorkerOptions,
): Promise<() => Promise<void>> {
  const worker = new Worker(
    NAME,
    ({ data }: { data: Job }) => run(data.analysisId),
    // A job whose worker died is started again once.
    { connection: { connectionString }, concurrency, maxStalledCount: 1 },
    createPostgresBackend,
  );
  worker.on('error', logError);
  worker.on('failed', (job, error) => {
    if (job === undefined) return;
    // The job goes first: a new request for the same analysis can only be queued without it.
    job
      .remove()
      .then(() => onFailure(job.data.analysisId, error))
      .catch(logError);
  });
  await worker.waitUntilReady();
  return () => worker.close();
}
