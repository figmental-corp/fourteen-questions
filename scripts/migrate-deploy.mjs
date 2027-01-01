/** Applies pending migrations during a Vercel deploy (see vercel.json). */
import { Client } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { migrate } from "drizzle-orm/neon-serverless/migrator";
import { requireAppDatabase } from "./database-guard.mjs";
import { loadLibraryForDeploy } from "./load-library.mjs";
import { loadZcta } from "./load-zcta.mjs";

// The app reads DATABASE_URL; migrations use the direct connection. Check both
// so the app can't be pointed at a different database than the one migrated.
requireAppDatabase("DATABASE_URL", process.env.DATABASE_URL);
const url = requireAppDatabase(
  "DATABASE_URL_UNPOOLED",
  process.env.DATABASE_URL_UNPOOLED,
);

const MIGRATION_LOCK = 14_000_014;
const client = new Client(url);
await client.connect();
try {
  // Overlapping deploys wait their turn. The lock is released on disconnect.
  await client.query("select pg_advisory_lock($1)", [MIGRATION_LOCK]);
  await migrate(drizzle({ client }), { migrationsFolder: "./drizzle" });
  console.log("Migrations are up to date.");
  const zips = await loadZcta((sql, params) => client.query(sql, params));
  console.log(`Zip data: ${zips} rows written.`);
  const questions = await loadLibraryForDeploy(
    (sql, params) => client.query(sql, params),
    process.env.VERCEL_ENV,
  );
  console.log(
    questions === null
      ? "Question library: left as it is (preview deploy)."
      : `Question library: ${questions} rows.`,
  );
} finally {
  await client.end();
}
