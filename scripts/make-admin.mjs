// Emergency access: makes an existing account an active admin.
// Usage: npm run make-admin -- <username>
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const here = path.dirname(fileURLToPath(import.meta.url));
try {
  process.loadEnvFile?.(path.join(here, "..", ".env"));
} catch {}

const username = process.argv[2];
if (!username) {
  console.error("Usage: npm run make-admin -- <username>");
  process.exit(1);
}
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const sql = postgres(url, { max: 1 });
const rows = await sql`
  UPDATE users SET role = 'admin', status = 'active' WHERE lower(username) = lower(${username}) RETURNING username`;
await sql.end();
if (rows.length === 0) {
  console.error(`No account called "${username}".`);
  process.exit(1);
}
console.log(`✔ ${rows[0].username} is now an active admin.`);
