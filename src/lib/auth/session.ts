import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { sql } from "@/lib/db";
import { isProduction } from "@/lib/config";

export const SESSION_COOKIE = "zf_session";
const SESSION_DAYS = 30;

export interface SessionUser {
  id: number;
  username: string;
  displayName: string;
  email: string;
  role: "admin" | "member";
  status: "pending" | "active" | "disabled";
  mustChangePassword: boolean;
  notifyReminders: boolean;
  notifyDms: boolean;
  notifyChat: boolean;
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Buffer.from(bytes).toString("base64url");
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Buffer.from(digest).toString("hex");
}

/** Creates a session row and sets the cookie. Only call from a Server Action or Route Handler. */
export async function createSession(userId: number): Promise<void> {
  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await sql`INSERT INTO sessions (id, user_id, expires_at) VALUES (${await sha256(token)}, ${userId}, ${expires})`;
  // Housekeeping: drop expired sessions now and then.
  if (Math.random() < 0.05) await sql`DELETE FROM sessions WHERE expires_at < now()`;
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await sql`DELETE FROM sessions WHERE id = ${await sha256(token)}`;
  store.delete(SESSION_COOKIE);
}

export async function destroyAllSessionsFor(userId: number): Promise<void> {
  await sql`DELETE FROM sessions WHERE user_id = ${userId}`;
}

/** The signed-in, active user for this request, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const rows = await sql<SessionUser[]>`
    SELECT u.id, u.username, u.display_name, u.email, u.role, u.status, u.must_change_password,
           u.notify_reminders, u.notify_dms, u.notify_chat
      FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ${await sha256(token)} AND s.expires_at > now() AND u.status = 'active'`;
  return rows[0] ?? null;
});
