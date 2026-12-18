import { execFileSync } from "node:child_process";
import postgres from "postgres";

/**
 * Database tests run against TEST_DATABASE_URL (a throwaway database: it is wiped).
 * Without it, only the pure unit tests run.
 */
const url = process.env.TEST_DATABASE_URL;
if (url) {
  process.env.DATABASE_URL = url;
  delete process.env.DATABASE_URL_UNPOOLED;
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  await sql.unsafe("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await sql.end();
  execFileSync("node", ["scripts/migrate.mjs"], { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });
}
