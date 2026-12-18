import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { listDirect, markRead } from "@/lib/services/messages";
import { findUserByUsername } from "@/lib/services/users";
import { Avatar } from "@/components/ui";
import { DirectThread } from "./thread";

export async function generateMetadata({ params }: PageProps<"/messages/[username]">): Promise<Metadata> {
  const other = await findUserByUsername(decodeURIComponent((await params).username));
  return { title: other ? `Messages with ${other.displayName}` : "Messages" };
}

export default async function ConversationPage({ params }: PageProps<"/messages/[username]">) {
  const user = await requireUser();
  const other = await findUserByUsername(decodeURIComponent((await params).username));
  if (!other) notFound();
  if (other.id === user.id) {
    return (
      <p className="py-10 text-center text-slate-500">
        That&apos;s you!{" "}
        <Link href="/messages" className="text-brand-700 hover:underline">
          Back to messages
        </Link>
      </p>
    );
  }
  await markRead(user.id, other.id);
  const messages = await listDirect(user.id, other.id);
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex items-center gap-3">
        <Link href="/messages" className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Back to messages">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <Avatar name={other.displayName} />
        <div>
          <h1 className="font-semibold">{other.displayName}</h1>
          <p className="text-xs text-slate-500">
            @{other.username}
            {other.status !== "active" && " · account inactive"}
          </p>
        </div>
      </div>
      <DirectThread initial={messages} meId={user.id} otherUsername={other.username} canSend={other.status === "active"} />
    </div>
  );
}
