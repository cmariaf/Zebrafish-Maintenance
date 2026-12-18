"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { sendDirectAction } from "@/app/actions/community";
import { ActionForm, SubmitButton, inputClass } from "@/components/form";
import { Time } from "@/components/time";
import { usePoll } from "@/components/use-poll";
import { Card, cx } from "@/components/ui";
import type { DirectMessage } from "@/lib/services/messages";

export function DirectThread({
  initial,
  meId,
  otherUsername,
  canSend,
}: {
  initial: DirectMessage[];
  meId: number;
  otherUsername: string;
  canSend: boolean;
}) {
  const { data, refresh } = usePoll<{ messages: DirectMessage[] }>(
    `/api/messages/${encodeURIComponent(otherUsername)}`,
    4000,
    { messages: initial },
  );
  const [draft, setDraft] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const lastId = data.messages.at(-1)?.id;
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [lastId]);

  return (
    <Card className="flex min-h-[60vh] flex-col overflow-hidden">
      <div className="flex-1 space-y-2 overflow-y-auto p-4">
        {data.messages.length === 0 && <p className="py-10 text-center text-sm text-slate-500">Say hello 👋</p>}
        {data.messages.map((m) => {
          const mine = m.senderId === meId;
          return (
            <div key={m.id} className={cx("flex", mine ? "justify-end" : "justify-start")}>
              <div
                className={cx(
                  "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm",
                  mine ? "rounded-br-md bg-brand-600 text-white" : "rounded-bl-md bg-slate-100 text-slate-900",
                )}
              >
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={cx("mt-0.5 text-right text-[11px]", mine ? "text-brand-100" : "text-slate-400")}>
                  <Time iso={m.createdAt} />
                  {mine && m.readAt && " · Seen"}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>
      <div className="border-t border-slate-100 bg-slate-50/60 p-3">
        {canSend ? (
          <ActionForm
            action={sendDirectAction}
            onSuccess={() => {
              setDraft("");
              void refresh();
            }}
            className="flex items-end gap-2"
          >
            <input type="hidden" name="to" value={otherUsername} />
            <textarea
              name="body"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (draft.trim()) e.currentTarget.form?.requestSubmit();
                }
              }}
              rows={Math.min(Math.max(draft.split("\n").length, 1), 5)}
              maxLength={2000}
              placeholder="Write a message…"
              aria-label="Write a message"
              className={cx(inputClass, "min-h-0 resize-none")}
              autoFocus
            />
            <SubmitButton disabled={!draft.trim()} aria-label="Send" className="!px-3">
              <Send className="h-4 w-4" />
            </SubmitButton>
          </ActionForm>
        ) : (
          <p className="text-center text-sm text-slate-500">This account is no longer active.</p>
        )}
      </div>
    </Card>
  );
}
