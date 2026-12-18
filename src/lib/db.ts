import "server-only";
import postgres from "postgres";
import { databaseUrl } from "./config";

type Sql = postgres.Sql<Record<string, never>>;

/** The client or a transaction: anything you can run a tagged query on. */
export type Db = Sql | postgres.TransactionSql<Record<string, never>>;

function createClient(): Sql {
  const url = databaseUrl();
  if (!url) throw new Error("DATABASE_URL is not set. See README → Configuration.");
  return postgres(url, {
    // Serverless functions each hold a small pool; the database pooler does the rest.
    max: Number(process.env.DATABASE_POOL_SIZE ?? 5),
    idle_timeout: 20,
    // Works behind transaction-mode poolers (Neon, Supabase, PgBouncer).
    prepare: false,
    // snake_case columns ⇄ camelCase properties.
    transform: postgres.camel,
    // Keep DATE columns as plain "YYYY-MM-DD" strings, so no time zone can shift them.
    types: {
      date: {
        to: 1082,
        from: [1082],
        serialize: (x: string) => x,
        parse: (x: string) => x,
      },
    },
    onnotice: () => {},
  }) as unknown as Sql;
}

const globalForDb = globalThis as unknown as { __zfSql?: Sql };

function getClient(): Sql {
  if (!globalForDb.__zfSql) globalForDb.__zfSql = createClient();
  return globalForDb.__zfSql;
}

/**
 * Shared database client. It is created on first use, so importing this file
 * never needs a database (for example while `next build` collects pages).
 */
export const sql: Sql = new Proxy(function () {} as unknown as Sql, {
  apply: (_target, _this, args) => (getClient() as unknown as (...a: unknown[]) => unknown)(...args),
  get: (_target, prop) => {
    const client = getClient() as unknown as Record<PropertyKey, unknown>;
    const value = client[prop];
    return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(client) : value;
  },
});
