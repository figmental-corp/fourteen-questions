import "server-only";
import { Pool } from "@neondatabase/serverless";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import { env } from "~/env";
import * as schema from "./schema";

// neon-serverless (WebSocket Pool) supports interactive transactions and
// SELECT … FOR UPDATE, which the quest state machine relies on.
// Created lazily so builds don't need a database.
let _db: NeonDatabase<typeof schema> | undefined;

export function db(): NeonDatabase<typeof schema> {
  if (!_db) {
    const pool = new Pool({ connectionString: env.DATABASE_URL });
    _db = drizzle({ client: pool, schema, casing: "snake_case" });
  }
  return _db;
}

export type Db = ReturnType<typeof db>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
