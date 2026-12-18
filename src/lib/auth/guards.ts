import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, type SessionUser } from "./session";

/** For pages: sends visitors who are not signed in to the login page. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}

export class AuthError extends Error {}

/** For Server Actions and API routes: throws instead of redirecting. */
export async function userOrThrow(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("You are signed out. Please sign in again.");
  return user;
}

export async function adminOrThrow(): Promise<SessionUser> {
  const user = await userOrThrow();
  if (user.role !== "admin") throw new AuthError("Only admins can do this.");
  return user;
}
