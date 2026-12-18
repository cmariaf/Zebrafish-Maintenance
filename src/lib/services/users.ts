import { sql, type Db } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { DUMMY_HASH, hashPassword, temporaryPassword, verifyPassword } from "@/lib/auth/password";

export interface UserRow {
  id: number;
  username: string;
  displayName: string;
  email: string;
  role: "admin" | "member";
  status: "pending" | "active" | "disabled";
  mustChangePassword: boolean;
  createdAt: Date;
}

export interface RegisterInput {
  username: string;
  displayName: string;
  email: string;
  password: string;
}

/**
 * Creates an account. The very first account becomes an active admin;
 * everyone after that waits for an admin to approve them.
 */
export async function registerUser(input: RegisterInput): Promise<UserRow> {
  const hash = await hashPassword(input.password);
  return sql.begin(async (tx) => {
    // Serialise registrations so two "first users" can't both become admin.
    await tx`LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE`;
    const taken = await tx<{ username: string; email: string }[]>`
      SELECT username, email FROM users
       WHERE lower(username) = lower(${input.username}) OR lower(email) = lower(${input.email})`;
    for (const t of taken) {
      if (t.username.toLowerCase() === input.username.toLowerCase())
        throw new UserError("That username is already taken.", "username");
      throw new UserError("An account with that email already exists.", "email");
    }
    const [{ n }] = await tx<{ n: number }[]>`SELECT count(*)::int AS n FROM users`;
    const first = n === 0;
    const [user] = await tx<UserRow[]>`
      INSERT INTO users (username, display_name, email, password_hash, role, status)
      VALUES (${input.username}, ${input.displayName}, ${input.email.toLowerCase()}, ${hash},
              ${first ? "admin" : "member"}, ${first ? "active" : "pending"})
      RETURNING id, username, display_name, email, role, status, must_change_password, created_at`;
    return user;
  }) as Promise<UserRow>;
}

export type AuthResult =
  | { ok: true; user: UserRow }
  | { ok: false; reason: "invalid" | "pending" | "disabled" };

/** Checks a username-or-email and password. Always does the same amount of work. */
export async function authenticate(login: string, password: string): Promise<AuthResult> {
  const rows = await sql<(UserRow & { passwordHash: string })[]>`
    SELECT id, username, display_name, email, role, status, must_change_password, created_at, password_hash
      FROM users WHERE lower(username) = lower(${login}) OR lower(email) = lower(${login})
     LIMIT 1`;
  const row = rows[0];
  const valid = await verifyPassword(password, row?.passwordHash ?? DUMMY_HASH);
  if (!row || !valid) return { ok: false, reason: "invalid" };
  if (row.status === "pending") return { ok: false, reason: "pending" };
  if (row.status === "disabled") return { ok: false, reason: "disabled" };
  const { passwordHash: _ignored, ...user } = row;
  void _ignored;
  return { ok: true, user };
}

export async function changePassword(userId: number, current: string, next: string): Promise<void> {
  const [row] = await sql<{ passwordHash: string }[]>`SELECT password_hash FROM users WHERE id = ${userId}`;
  if (!row || !(await verifyPassword(current, row.passwordHash)))
    throw new UserError("Your current password is not correct.", "current");
  if (current === next) throw new UserError("Choose a password different from the current one.", "password");
  await sql`UPDATE users SET password_hash = ${await hashPassword(next)}, must_change_password = false WHERE id = ${userId}`;
}

export async function listUsers(): Promise<UserRow[]> {
  return sql<UserRow[]>`
    SELECT id, username, display_name, email, role, status, must_change_password, created_at
      FROM users ORDER BY (status = 'pending') DESC, lower(display_name)`;
}

export async function listActiveMembers(): Promise<Pick<UserRow, "id" | "username" | "displayName">[]> {
  return sql`SELECT id, username, display_name FROM users WHERE status = 'active' ORDER BY lower(display_name)`;
}

export async function findUserByUsername(username: string) {
  const rows = await sql<Pick<UserRow, "id" | "username" | "displayName" | "status">[]>`
    SELECT id, username, display_name, status FROM users WHERE lower(username) = lower(${username})`;
  return rows[0] ?? null;
}

async function activeAdminCount(tx: Db = sql): Promise<number> {
  const [{ n }] = await tx<{ n: number }[]>`SELECT count(*)::int AS n FROM users WHERE role = 'admin' AND status = 'active'`;
  return n;
}

async function getUser(id: number, tx: Db = sql): Promise<UserRow> {
  const [u] = await tx<UserRow[]>`
    SELECT id, username, display_name, email, role, status, must_change_password, created_at FROM users WHERE id = ${id}`;
  if (!u) throw new UserError("That account no longer exists.");
  return u;
}

/** Admin: change a member's role. The last active admin can't be demoted. */
export async function setRole(targetId: number, role: "admin" | "member"): Promise<void> {
  await sql.begin(async (tx) => {
    await tx`LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE`;
    const u = await getUser(targetId, tx);
    if (u.role === "admin" && role === "member" && u.status === "active" && (await activeAdminCount(tx)) <= 1)
      throw new UserError("There must always be at least one admin. Make someone else admin first.");
    await tx`UPDATE users SET role = ${role} WHERE id = ${targetId}`;
  });
}

/** Admin: approve, disable or re-enable an account. */
export async function setStatus(targetId: number, status: "active" | "disabled"): Promise<void> {
  await sql.begin(async (tx) => {
    await tx`LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE`;
    const u = await getUser(targetId, tx);
    if (status === "disabled" && u.role === "admin" && u.status === "active" && (await activeAdminCount(tx)) <= 1)
      throw new UserError("You can't disable the last admin.");
    await tx`UPDATE users SET status = ${status} WHERE id = ${targetId}`;
    if (status === "disabled") await tx`DELETE FROM sessions WHERE user_id = ${targetId}`;
  });
}

/** Admin: reject (delete) an account that was never approved. */
export async function rejectPending(targetId: number): Promise<void> {
  const res = await sql`DELETE FROM users WHERE id = ${targetId} AND status = 'pending'`;
  if (res.count === 0) throw new UserError("Only accounts that are waiting for approval can be rejected.");
}

/** Admin: give a member a temporary password they must change at next sign-in. */
export async function resetPassword(targetId: number): Promise<string> {
  await getUser(targetId);
  const temp = temporaryPassword();
  await sql`UPDATE users SET password_hash = ${await hashPassword(temp)}, must_change_password = true WHERE id = ${targetId}`;
  await sql`DELETE FROM sessions WHERE user_id = ${targetId}`;
  return temp;
}

export async function updateProfile(
  userId: number,
  p: { displayName: string; notifyReminders: boolean; notifyDms: boolean; notifyChat: boolean },
): Promise<void> {
  await sql`
    UPDATE users SET display_name = ${p.displayName}, notify_reminders = ${p.notifyReminders},
           notify_dms = ${p.notifyDms}, notify_chat = ${p.notifyChat}
     WHERE id = ${userId}`;
}
