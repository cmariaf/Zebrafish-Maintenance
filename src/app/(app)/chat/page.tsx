import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { listChat } from "@/lib/services/messages";
import { PageHeader } from "@/components/ui";
import { ChatRoom } from "./chat-room";

export const metadata: Metadata = { title: "Lab chat" };

export default async function ChatPage() {
  const user = await requireUser();
  const messages = await listChat();
  return (
    <>
      <PageHeader
        title="Lab chat"
        description="Say when you're breeding and ask if anyone needs embryos or fish. Reply in a thread or message someone privately."
      />
      <ChatRoom initial={messages} me={{ id: user.id, isAdmin: user.role === "admin" }} />
    </>
  );
}
