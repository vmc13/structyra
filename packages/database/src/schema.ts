import { sql } from 'drizzle-orm';
import { customType, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });

/** One analysis of one commit. The snapshot is a gzip-compressed JSON document (ADR 0007). */
export const analyses = pgTable(
  'analyses',
  {
    id: uuid().primaryKey().defaultRandom(),
    owner: text().notNull(),
    name: text().notNull(),
    commitSha: text('commit_sha').notNull(),
    analyzerVersion: text('analyzer_version').notNull(),
    status: text({ enum: ['queued', 'fetching', 'analysing', 'ready', 'failed'] })
      .notNull()
      .default('queued'),
    /** Stable code, present only when the status is `failed`. */
    errorCode: text('error_code'),
    snapshot: bytea(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // GitHub ignores the case of owners and names.
    uniqueIndex('analyses_commit_key').on(
      sql`lower(${table.owner})`,
      sql`lower(${table.name})`,
      table.commitSha,
      table.analyzerVersion,
    ),
  ],
);
