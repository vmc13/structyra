import { join } from 'node:path';
import { runMigrations } from 'bullmq';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';

/** Any fixed number works, as long as nothing else in the database uses it. */
const LOCK = 7_283_001;

/** Creates or updates every table, including those of the queue. Safe to call from many processes. */
export async function migrateDatabase(connectionString: string): Promise<void> {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    // Held until the connection closes, so the API and the worker can start together.
    await client.query('select pg_advisory_lock($1)', [LOCK]);
    await migrate(drizzle(client), {
      migrationsFolder: join(import.meta.dirname, '../migrations'),
    });
    await runMigrations(client);
  } finally {
    await client.end();
  }
}
