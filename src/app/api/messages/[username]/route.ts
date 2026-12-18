import { NextResponse, type NextRequest } from "next/server";
import { withUser } from "@/lib/api";
import { listDirect, markRead } from "@/lib/services/messages";
import { findUserByUsername } from "@/lib/services/users";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/messages/[username]">) {
  const { username } = await ctx.params;
  return withUser(async (user) => {
    const other = await findUserByUsername(username);
    if (!other) throw NextResponse.json({ error: "not_found" }, { status: 404 });
    await markRead(user.id, other.id);
    return { messages: await listDirect(user.id, other.id) };
  });
}
