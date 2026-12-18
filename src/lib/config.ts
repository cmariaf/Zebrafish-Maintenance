import "server-only";

/**
 * Email domains allowed to register, from ALLOWED_EMAIL_DOMAINS
 * (comma-separated, e.g. "university.edu,med.university.edu").
 * Subdomains of a listed domain are allowed too.
 */
export function allowedEmailDomains(): string[] {
  return (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

export function isAllowedEmail(email: string, domains = allowedEmailDomains()): boolean {
  const at = email.lastIndexOf("@");
  if (at < 1) return false;
  const domain = email.slice(at + 1).toLowerCase();
  if (domains.length === 0) return process.env.NODE_ENV !== "production";
  return domains.some((d) => domain === d || domain.endsWith(`.${d}`));
}

export function pushConfig() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@example.com";
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject };
}

/** The database connection string. Vercel's Neon integration may name it POSTGRES_URL. */
export function databaseUrl(): string | undefined {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || undefined;
}

/** Settings that must be present before anyone can use the app. */
export function missingSetup(): string[] {
  const missing: string[] = [];
  if (!databaseUrl()) missing.push("database");
  if (isProduction && allowedEmailDomains().length === 0) missing.push("domains");
  return missing;
}

export const isProduction = process.env.NODE_ENV === "production";
