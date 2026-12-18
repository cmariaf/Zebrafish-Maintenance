import "server-only";
import { NextResponse } from "next/server";
import { getCurrentUser, type SessionUser } from "./auth/session";

/** Runs a JSON GET handler for a signed-in user; 401 otherwise. Responses are never cached. */
export async function withUser(fn: (user: SessionUser) => Promise<unknown>): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(await fn(user), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof Response) return err as NextResponse;
    console.error(err);
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
