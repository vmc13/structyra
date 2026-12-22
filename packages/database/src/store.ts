import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import {
  errorCodeSchema,
  type AnalysisStatus,
  type AnalysisSummary,
  type ErrorCode,
} from '@structyra/contracts';
import type { Snapshot } from '@structyra/core';
import { and, eq, isNotNull, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { analyses } from './schema.js';

const compress = promisify(gzip);

export interface AnalysisKey {
  readonly owner: string;
  readonly name: string;
  readonly commitSha: string;
  readonly analyzerVersion: string;
}

export interface AnalysisStore {
  /** Returns the analysis of this commit, creating it if needed. A failed one starts again. */
  request(key: AnalysisKey): Promise<AnalysisSummary>;
  find(id: string): Promise<AnalysisSummary | undefined>;
  /** Gzip-compressed JSON. */
  findSnapshot(id: string): Promise<Buffer | undefined>;
  setStatus(id: string, status: Exclude<AnalysisStatus, 'ready' | 'failed'>): Promise<void>;
  complete(id: string, snapshot: Snapshot): Promise<void>;
  fail(id: string, errorCode: ErrorCode): Promise<void>;
  close(): Promise<void>;
}

const summaryColumns = {
  id: analyses.id,
  owner: analyses.owner,
  name: analyses.name,
  commitSha: analyses.commitSha,
  status: analyses.status,
  errorCode: analyses.errorCode,
};

type SummaryRow = Pick<typeof analyses.$inferSelect, keyof typeof summaryColumns>;

const toSummary = ({ owner, name, errorCode, ...row }: SummaryRow): AnalysisSummary => ({
  ...row,
  repository: { owner, name },
  ...(errorCode === null ? {} : { errorCode: errorCodeSchema.catch('internal').parse(errorCode) }),
});

export function createAnalysisStore(connectionString: string): AnalysisStore {
  const pool = new Pool({ connectionString });
  // Without a listener, losing an idle connection would stop the process. The pool replaces it.
  pool.on('error', (error) => {
    console.error('Lost a database connection:', error.message);
  });
  const db = drizzle(pool);

  const update = async (
    id: string,
    values: Partial<typeof analyses.$inferInsert>,
  ): Promise<void> => {
    await db
      .update(analyses)
      .set({ ...values, updatedAt: sql`now()` })
      .where(eq(analyses.id, id));
  };

  return {
    async request(key) {
      const isSame = and(
        sql`lower(${analyses.owner}) = lower(${key.owner})`,
        sql`lower(${analyses.name}) = lower(${key.name})`,
        eq(analyses.commitSha, key.commitSha),
        eq(analyses.analyzerVersion, key.analyzerVersion),
      );
      await db.insert(analyses).values(key).onConflictDoNothing();
      await db
        .update(analyses)
        .set({ status: 'queued', errorCode: null, updatedAt: sql`now()` })
        .where(and(isSame, eq(analyses.status, 'failed')));
      const [row] = await db.select(summaryColumns).from(analyses).where(isSame);
      if (row === undefined) throw new Error('The analysis disappeared while it was requested');
      return toSummary(row);
    },

    async find(id) {
      const [row] = await db.select(summaryColumns).from(analyses).where(eq(analyses.id, id));
      return row && toSummary(row);
    },

    async findSnapshot(id) {
      const [row] = await db
        .select({ snapshot: analyses.snapshot })
        .from(analyses)
        .where(and(eq(analyses.id, id), isNotNull(analyses.snapshot)));
      return row?.snapshot ?? undefined;
    },

    setStatus: (id, status) => update(id, { status }),
    fail: (id, errorCode) => update(id, { status: 'failed', errorCode }),
    async complete(id, snapshot) {
      await update(id, { status: 'ready', snapshot: await compress(JSON.stringify(snapshot)) });
    },
    close: () => pool.end(),
  };
}
