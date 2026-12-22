import { z } from 'zod';

export const analysisRequestSchema = z.object({
  url: z.string().max(300),
  /** Branch, tag or full commit SHA. The default branch when absent. */
  ref: z.string().min(1).max(255).optional(),
});

export const errorCodeSchema = z.enum([
  // Reading the repository. The same codes as `GitError`.
  'invalid-ref',
  'repository-not-found',
  'repository-moved',
  'ref-not-found',
  'too-large',
  'too-many-files',
  'timeout',
  'cancelled',
  'git-failed',
  // Everything else.
  'invalid-url',
  'invalid-request',
  'analysis-failed',
  'not-found',
  'not-ready',
  'rate-limited',
  'internal',
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

export const analysisStatusSchema = z.enum(['queued', 'fetching', 'analysing', 'ready', 'failed']);
export type AnalysisStatus = z.infer<typeof analysisStatusSchema>;

export const analysisSchema = z.object({
  id: z.uuid(),
  repository: z.object({ owner: z.string(), name: z.string() }),
  commitSha: z.string(),
  status: analysisStatusSchema,
  /** Present only when the status is `failed`. */
  errorCode: errorCodeSchema.optional(),
});
export type AnalysisSummary = z.infer<typeof analysisSchema>;

export const errorResponseSchema = z.object({ error: z.object({ code: errorCodeSchema }) });
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
