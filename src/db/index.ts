import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// Prefer the standard Vercel variable; fall back to the connected Neon integration.
const databaseUrl =
  process.env.DATABASE_URL ||
  process.env.AZIMI_DB_DATABASE_URL ||
  process.env.AZIMI_DB_POSTGRES_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL or AZIMI_DB_DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool);
