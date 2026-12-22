import { setTimeout as delay } from 'node:timers/promises';
import { gunzipSync } from 'node:zlib';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { ANALYZER_VERSION } from '@structyra/analyzer/version';
import {
  analysisRequestSchema,
  type AnalysisSummary,
  type ErrorCode,
  type ErrorResponse,
} from '@structyra/contracts';
import type { AnalysisQueue, AnalysisStore } from '@structyra/database';
import { GitError, parseGitHubUrl, type GitHubRepository } from '@structyra/git-integration';
import fastify, { type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { z } from 'zod';

const POLL_MS = 500;
const HEARTBEAT_MS = 15_000;

/** The other codes describe a problem with the repository and use 422. */
const HTTP_STATUS: Partial<Record<ErrorCode, number>> = {
  'invalid-url': 400,
  'invalid-request': 400,
  'invalid-ref': 400,
  'repository-not-found': 404,
  'ref-not-found': 404,
  'not-found': 404,
  'not-ready': 409,
  'rate-limited': 429,
  internal: 500,
  'git-failed': 502,
  timeout: 504,
};

class ApiError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}

export interface ApiDependencies {
  readonly store: Pick<AnalysisStore, 'request' | 'find' | 'findSnapshot'>;
  readonly queue: Pick<AnalysisQueue, 'add'>;
  readonly resolveCommit: (
    repository: GitHubRepository,
    ref: string | undefined,
  ) => Promise<string>;
}

const isFinished = ({ status }: AnalysisSummary): boolean =>
  status === 'ready' || status === 'failed';

function errorCodeOf(error: unknown): ErrorCode {
  if (error instanceof ApiError || error instanceof GitError) return error.code;
  const status = (error as { statusCode?: number }).statusCode ?? 500;
  if (status === 429) return 'rate-limited';
  return status < 500 ? 'invalid-request' : 'internal';
}

export async function createApi(
  { store, queue, resolveCommit }: ApiDependencies,
  options: FastifyServerOptions = {},
): Promise<FastifyInstance> {
  const api = fastify({ bodyLimit: 4096, ...options });
  await api.register(helmet);
  await api.register(rateLimit, { max: 300, timeWindow: '1 minute' });

  api.setErrorHandler((error, request, reply) => {
    const code = errorCodeOf(error);
    if (code === 'internal' || code === 'git-failed') request.log.error(error);
    return reply.code(HTTP_STATUS[code] ?? 422).send({ error: { code } } satisfies ErrorResponse);
  });
  api.setNotFoundHandler(() => {
    throw new ApiError('not-found');
  });

  const findAnalysis = async (params: unknown): Promise<AnalysisSummary> => {
    const { success, data } = z.object({ id: z.uuid() }).safeParse(params);
    const analysis = success ? await store.find(data.id) : undefined;
    if (analysis === undefined) throw new ApiError('not-found');
    return analysis;
  };

  api.get('/health', () => ({ status: 'ok' }));

  api.post(
    '/v1/analyses',
    // Each request asks GitHub for a commit, and may start an expensive analysis.
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { success, data } = analysisRequestSchema.safeParse(request.body);
      if (!success) throw new ApiError('invalid-request');
      const repository = parseGitHubUrl(data.url);
      if (repository === undefined) throw new ApiError('invalid-url');

      const commitSha = await resolveCommit(repository, data.ref);
      const analysis = await store.request({
        ...repository,
        commitSha,
        analyzerVersion: ANALYZER_VERSION,
      });
      if (isFinished(analysis)) return analysis;
      // Harmless when it is queued already, and repairs an analysis whose job was lost.
      await queue.add(analysis.id);
      return reply.code(202).send(analysis);
    },
  );

  api.get('/v1/analyses/:id', ({ params }) => findAnalysis(params));

  api.get('/v1/analyses/:id/snapshot', async ({ params, headers }, reply) => {
    const { id } = await findAnalysis(params);
    const snapshot = await store.findSnapshot(id);
    if (snapshot === undefined) throw new ApiError('not-ready');
    void reply
      .type('application/json')
      .header('cache-control', 'public, max-age=31536000, immutable')
      .header('vary', 'accept-encoding');
    return headers['accept-encoding']?.includes('gzip') === true
      ? reply.header('content-encoding', 'gzip').send(snapshot)
      : reply.send(gunzipSync(snapshot));
  });

  let isClosing = false;
  api.addHook('preClose', () => {
    isClosing = true;
    return Promise.resolve();
  });

  api.get('/v1/analyses/:id/events', async ({ params, log }, reply) => {
    let analysis = await findAnalysis(params);
    reply.hijack();
    const stream = reply.raw;
    stream.writeHead(200, {
      'content-type': 'text/event-stream',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    });
    const send = (): void => {
      stream.write(`data: ${JSON.stringify(analysis)}\n\n`);
    };
    send();
    try {
      // ponytail: every viewer asks the database twice a second. Use LISTEN/NOTIFY when that shows.
      let quietSince = Date.now();
      while (!isFinished(analysis) && !stream.destroyed && !isClosing) {
        await delay(POLL_MS);
        const latest = await store.find(analysis.id);
        if (latest === undefined) break;
        if (latest.status !== analysis.status) {
          analysis = latest;
          send();
          quietSince = Date.now();
        } else if (Date.now() - quietSince > HEARTBEAT_MS) {
          // A comment, so that proxies keep the connection open.
          stream.write(':\n\n');
          quietSince = Date.now();
        }
      }
    } catch (error) {
      // Headers are gone already. The browser reconnects by itself.
      log.error(error);
    }
    stream.end();
  });

  return api;
}
