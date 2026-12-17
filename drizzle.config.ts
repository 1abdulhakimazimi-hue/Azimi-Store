import { defineConfig } from "drizzle-kit";

const databaseUrl =
  process.env.DATABASE_URL ||
  process.env.AZIMI_DB_DATABASE_URL ||
  process.env.AZIMI_DB_POSTGRES_URL;

if (!databaseUrl) {
  throw new Error("Set DATABASE_URL or AZIMI_DB_DATABASE_URL before syncing the database schema.");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  dbCredentials: { url: databaseUrl },
});
