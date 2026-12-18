import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { listConversations } from "@/lib/services/messages";
import { listActiveMembers } from "@/lib/services/users";
import { Time } from "@/components/time";
import { Avatar, Card, CardHeader, EmptyState, PageHeader, cx } from "@/components/ui";
import { NewConversation } from "./new-conversation";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage() {
  const user = await requireUser();
  const [conversations, members] = await Promise.all([listConversations(user.id), listActiveMembers()]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Messages" description="Private conversations with lab members." />
      <Card className="mb-6 p-4">
        <NewConversation members={members.filter((m) => m.id !== user.id)} />
      </Card>
      <Card className="overflow-hidden">
        <CardHeader title="Conversations" />
        {conversations.length === 0 ? (
          <EmptyState icon={<MessageCircle className="h-6 w-6" />} title="No conversations yet">
            Pick someone above, or use “Message privately” on a chat post.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {conversations.map((c) => (
              <li key={c.otherId}>
                <Link href={`/messages/${encodeURIComponent(c.username)}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                  <Avatar name={c.displayName} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className={cx("truncate text-sm", c.unread ? "font-bold" : "font-medium")}>{c.displayName}</span>
                      <Time iso={c.lastAt} className="shrink-0 text-xs text-slate-400" />
                    </div>
                    <p className={cx("truncate text-sm", c.unread ? "text-slate-900" : "text-slate-500")}>
                      {c.lastFromMe && "You: "}
                      {c.lastBody}
                    </p>
                  </div>
                  {c.unread > 0 && (
                    <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-600 px-1.5 text-xs font-bold text-white">
                      {c.unread}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
