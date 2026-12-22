import { parseRepositoryPath, type RepositoryPath, type Snapshot } from '@structyra/core';
import { z } from 'zod';

const path = z.custom<RepositoryPath>(
  (value) => typeof value === 'string' && parseRepositoryPath(value) !== undefined,
  'Invalid repository path',
);
const count = z.int().nonnegative();
const line = z.int().positive();

const symbol = z.object({
  name: z.string(),
  kind: z.enum(['class', 'function', 'method']),
  line,
  endLine: line,
  complexity: line.exactOptional(),
});

const file = z.object({
  path,
  language: z.string(),
  codeLines: count,
  syntax: z
    .object({ complexity: count, symbols: z.array(symbol), hasErrors: z.boolean() })
    .exactOptional(),
});

const dependency = z.object({
  from: path,
  specifier: z.string(),
  status: z.enum(['verified', 'inferred', 'ambiguous', 'unresolved', 'external']),
  targets: z.array(path),
  kind: z.enum(['import', 're-export', 'dynamic-import', 'require']),
  typeOnly: z.boolean(),
  line,
  rule: z.string(),
});

/** The stored and transmitted form of an analysis. */
export const snapshotSchema = z.object({
  schemaVersion: z.literal(2),
  repository: z.object({ owner: z.string(), name: z.string() }),
  commitSha: z.string().regex(/^[\da-f]{40}$/),
  analyzerVersion: z.string(),
  files: z.array(file),
  otherFiles: z.array(path),
  dependencies: z.array(dependency),
  coverage: z.object({
    unparsedFiles: count,
    oversizedFiles: count,
    computedImports: count,
  }),
}) satisfies z.ZodType<Snapshot>;

/** Throws when the data does not match the schema. */
export function parseSnapshot(data: unknown): Snapshot {
  return snapshotSchema.parse(data);
}
