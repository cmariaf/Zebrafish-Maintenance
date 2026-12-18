// Applies every .sql file in /migrations that has not been applied yet, in name order.
// Runs automatically before `next build`, and can be run by hand with `npm run db:migrate`.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, "..", "migrations");

try {
  process.loadEnvFile?.(path.join(here, "..", ".env"));
} catch {
  // No .env file: rely on the real environment (e.g. Vercel).
}

const url =
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL_NON_POOLING ||
  process.env.POSTGRES_URL;
if (!url) {
  if (process.env.VERCEL) {
    // First deployment on Vercel, before a database is connected: build anyway,
    // so the project exists. The site shows a "finish setup" page until then.
    console.warn("⚠ No database connected yet. Skipping migrations. Connect a database and redeploy (see README).");
    process.exit(0);
  }
  console.error("✖ DATABASE_URL is not set. Copy .env.example to .env and fill it in (see README).");
  process.exit(1);
}

const sql = postgres(url, { max: 1, onnotice: () => {} });

try {
  // Only one migration run at a time, even if two deployments build together.
  await sql`SELECT pg_advisory_lock(727274)`;
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`;
  const done = new Set((await sql`SELECT name FROM schema_migrations`).map((r) => r.name));
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  let applied = 0;
  for (const file of files) {
    if (done.has(file)) continue;
    const text = await readFile(path.join(dir, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(text);
      await tx`INSERT INTO schema_migrations (name) VALUES (${file})`;
    });
    console.log(`✔ applied ${file}`);
    applied++;
  }
  console.log(applied ? `Database up to date (${applied} new).` : "Database already up to date.");
} catch (err) {
  console.error("✖ Migration failed:", err.message);
  process.exitCode = 1;
} finally {
  await sql`SELECT pg_advisory_unlock(727274)`.catch(() => {});
  await sql.end();
}
