import type { NextRequest } from "next/server";
import { withUser } from "@/lib/api";
import { listChat, listReplies } from "@/lib/services/messages";

export async function GET(req: NextRequest) {
  return withUser(async () => {
    const thread = Number(req.nextUrl.searchParams.get("thread"));
    if (Number.isInteger(thread) && thread > 0) return { messages: await listReplies(thread) };
    return { messages: await listChat() };
  });
}
