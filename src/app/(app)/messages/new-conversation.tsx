"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buttonClass, cx } from "@/components/ui";
import { inputClass } from "@/components/form";

export function NewConversation({ members }: { members: { username: string; displayName: string }[] }) {
  const router = useRouter();
  const [to, setTo] = useState("");
  return (
    <form
      className="flex flex-col gap-2 sm:flex-row"
      onSubmit={(e) => {
        e.preventDefault();
        if (to) router.push(`/messages/${encodeURIComponent(to)}`);
      }}
    >
      <label htmlFor="new-dm" className="sr-only">
        Start a conversation with
      </label>
      <select id="new-dm" value={to} onChange={(e) => setTo(e.target.value)} className={cx(inputClass, "flex-1")}>
        <option value="">Start a conversation with…</option>
        {members.map((m) => (
          <option key={m.username} value={m.username}>
            {m.displayName} (@{m.username})
          </option>
        ))}
      </select>
      <button type="submit" disabled={!to} className={buttonClass("primary")}>
        Open
      </button>
    </form>
  );
}
