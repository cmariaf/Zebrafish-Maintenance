import "server-only";
import { headers } from "next/headers";
import { sql } from "@/lib/db";

const WINDOW_MINUTES = 15;

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

/** True if `key` has had `limit` or more failures in the last 15 minutes. */
export async function isRateLimited(key: string, limit: number): Promise<boolean> {
  const [row] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM auth_attempts
     WHERE key = ${key} AND created_at > now() - make_interval(mins => ${WINDOW_MINUTES})`;
  return row.n >= limit;
}

export async function recordFailure(...keys: string[]): Promise<void> {
  for (const key of keys) await sql`INSERT INTO auth_attempts (key) VALUES (${key})`;
  if (Math.random() < 0.05) await sql`DELETE FROM auth_attempts WHERE created_at < now() - interval '1 day'`;
}

export async function clearFailures(key: string): Promise<void> {
  await sql`DELETE FROM auth_attempts WHERE key = ${key}`;
}
