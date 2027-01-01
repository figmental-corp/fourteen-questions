import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { Db } from "~/server/db";
import * as schema from "~/server/db/schema";

/**
 * In-memory Postgres with the app's migrations applied and the app's casing.
 *
 * Limit: PGlite has a single connection, so queries run one at a time. Tests
 * here cannot prove behavior under truly concurrent requests (races, lock
 * contention); they only prove repeat calls and sequential conflicts.
 */
export async function createTestDb() {
  const client = new PGlite();
  const pg = drizzle({ client, schema, casing: "snake_case" });
  await migrate(pg, { migrationsFolder: "./drizzle" });
  return {
    // PGlite and Neon share the Drizzle query API; services only use that.
    db: pg as unknown as Db,
    query: async (sql: string, params: unknown[] = []) => {
      const { rows } = await client.query(sql, params);
      // biome-ignore lint/suspicious/noExplicitAny: matches loadZcta's query type
      return { rows: rows as any[] };
    },
    close: () => client.close(),
  };
}
