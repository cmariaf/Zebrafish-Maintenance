"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CornerDownRight, MessageCircle, MessagesSquare, Send, Trash2 } from "lucide-react";
import { deleteChatAction, postChatAction } from "@/app/actions/community";
import { ActionButton, ActionForm, SubmitButton, inputClass } from "@/components/form";
import { Time } from "@/components/time";
import { usePoll } from "@/components/use-poll";
import { Avatar, Card, EmptyState, cx } from "@/components/ui";
import type { ChatMessage } from "@/lib/services/messages";

type Me = { id: number; isAdmin: boolean };

const TEMPLATES = [
  "I'm breeding [line] tomorrow morning. Does anyone need embryos?",
  "Does anyone have spare [line] fish for an experiment this week?",
];

export function ChatRoom({ initial, me }: { initial: ChatMessage[]; me: Me }) {
  const { data, refresh } = usePoll<{ messages: ChatMessage[] }>("/api/chat", 5000, { messages: initial });
  const [openThread, setOpenThread] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const lastId = data.messages.at(-1)?.id;

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  return (
    <Card className="flex min-h-[60vh] flex-col overflow-hidden">
      <div className="flex-1 space-y-1 overflow-y-auto p-3 sm:p-5">
        {data.messages.length === 0 && (
          <EmptyState icon={<MessagesSquare className="h-6 w-6" />} title="No messages yet">
            Start the conversation, for example by saying when you&apos;re breeding next.
          </EmptyState>
        )}
        {data.messages.map((m) => (
          <div key={m.id}>
            <MessageRow m={m} me={me} onReply={() => setOpenThread(openThread === m.id ? null : m.id)} refresh={refresh} />
            {openThread === m.id && <Thread parent={m} me={me} onPosted={refresh} />}
          </div>
        ))}
        <div ref={bottom} />
      </div>
      <div className="border-t border-slate-100 bg-slate-50/60 p-3 sm:p-4">
        {draft === "" && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {TEMPLATES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDraft(t)}
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 hover:border-brand-300 hover:text-brand-700"
              >
                {t.length > 48 ? t.slice(0, 46) + "…" : t}
              </button>
            ))}
          </div>
        )}
        <Composer
          value={draft}
          onChange={setDraft}
          placeholder="Write to the whole lab…"
          onSent={() => {
            setDraft("");
            void refresh();
          }}
        />
      </div>
    </Card>
  );
}

function MessageRow({ m, me, onReply, refresh, compact }: { m: ChatMessage; me: Me; onReply?: () => void; refresh: () => void; compact?: boolean }) {
  const name = m.displayName ?? "Former member";
  const mine = m.userId === me.id;
  return (
    <div className="group flex gap-3 rounded-xl px-2 py-2 hover:bg-slate-50">
      <Avatar name={name} size={compact ? "sm" : "md"} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm font-semibold text-slate-900">{name}</span>
          <Time iso={m.createdAt} className="text-xs text-slate-400" />
        </div>
        {m.deleted ? (
          <p className="text-sm italic text-slate-400">Message deleted</p>
        ) : (
          <p className="whitespace-pre-wrap break-words text-sm text-slate-800">{m.body}</p>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
          {onReply && !m.deleted && (
            <button type="button" onClick={onReply} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline">
              <CornerDownRight className="h-3.5 w-3.5" />
              {m.replyCount > 0 ? `${m.replyCount} repl${m.replyCount === 1 ? "y" : "ies"}` : "Reply"}
            </button>
          )}
          {!mine && m.username && !m.deleted && (
            <Link href={`/messages/${encodeURIComponent(m.username)}`} className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900">
              <MessageCircle className="h-3.5 w-3.5" /> Message privately
            </Link>
          )}
          {(mine || me.isAdmin) && !m.deleted && (
            <span className="opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
              <ActionButton onDone={refresh} action={deleteChatAction} fields={{ id: m.id }} variant="ghost" size="sm" confirm="Delete this message?" className="!px-1.5 !py-0.5 text-xs">
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </ActionButton>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function Thread({ parent, me, onPosted }: { parent: ChatMessage; me: Me; onPosted: () => void }) {
  const { data, refresh } = usePoll<{ messages: ChatMessage[] }>(`/api/chat?thread=${parent.id}`, 5000, { messages: [] });
  const [draft, setDraft] = useState("");
  return (
    <div className="mb-3 ml-6 border-l-2 border-brand-100 pl-3 sm:ml-12">
      {data.messages.map((r) => (
        <MessageRow key={r.id} m={r} me={me} refresh={refresh} compact />
      ))}
      <div className="mt-1 pl-2">
        <Composer
          value={draft}
          onChange={setDraft}
          parentId={parent.id}
          placeholder={`Reply to ${parent.displayName ?? "this message"}…`}
          onSent={() => {
            setDraft("");
            void refresh();
            onPosted();
          }}
          autoFocus
        />
      </div>
    </div>
  );
}

function Composer({
  value,
  onChange,
  onSent,
  parentId,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  onSent: () => void;
  parentId?: number;
  placeholder: string;
  autoFocus?: boolean;
}) {
  return (
    <div>
      <ActionForm action={postChatAction} onSuccess={onSent} className="flex items-end gap-2">
        {parentId && <input type="hidden" name="parentId" value={parentId} />}
        <textarea
          name="body"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (value.trim()) e.currentTarget.form?.requestSubmit();
            }
          }}
          rows={value.split("\n").length > 1 ? Math.min(value.split("\n").length, 5) : 1}
          maxLength={2000}
          placeholder={placeholder}
          aria-label={placeholder}
          autoFocus={autoFocus}
          className={cx(inputClass, "min-h-0 resize-none")}
        />
        <SubmitButton disabled={!value.trim()} aria-label="Send" className="!px-3">
          <Send className="h-4 w-4" />
        </SubmitButton>
      </ActionForm>
    </div>
  );
}
