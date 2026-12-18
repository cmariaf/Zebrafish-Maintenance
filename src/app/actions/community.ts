"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { runAction, type ActionState } from "@/lib/action";
import { userOrThrow } from "@/lib/auth/guards";
import { sql } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { deleteChat, postChat, sendDirect } from "@/lib/services/messages";
import {
  CATEGORIES,
  createObservation,
  deleteObservation,
  reopenObservation,
  resolveObservation,
} from "@/lib/services/observations";
import { sendPush } from "@/lib/services/push";
import { findUserByUsername } from "@/lib/services/users";
import { formObject, id, messageBody, observationSchema, optionalText } from "@/lib/validation";

const preview = (s: string) => (s.length > 120 ? `${s.slice(0, 117)}…` : s);

export async function postChatAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await userOrThrow();
    const body = messageBody.parse(form.get("body"));
    const rawParent = form.get("parentId");
    const parentId = rawParent ? id.parse(rawParent) : null;
    await postChat(user.id, body, parentId);
    after(async () => {
      const recipients = await sql<{ id: number }[]>`
        SELECT id FROM users WHERE status = 'active' AND notify_chat AND id <> ${user.id}`;
      await sendPush(
        recipients.map((r) => r.id),
        { title: `${user.displayName} in Lab chat`, body: preview(body), url: "/chat", tag: "chat" },
      );
    });
    revalidatePath("/chat");
  });
}

export async function deleteChatAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await userOrThrow();
    await deleteChat(id.parse(form.get("id")), user);
    revalidatePath("/chat");
  });
}

export async function sendDirectAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await userOrThrow();
    const body = messageBody.parse(form.get("body"));
    const other = await findUserByUsername(String(form.get("to") ?? ""));
    if (!other) throw new UserError("That person was not found.");
    await sendDirect(user.id, other.id, body);
    after(async () => {
      const [r] = await sql<{ notifyDms: boolean }[]>`SELECT notify_dms FROM users WHERE id = ${other.id}`;
      if (r?.notifyDms)
        await sendPush([other.id], {
          title: `Message from ${user.displayName}`,
          body: preview(body),
          url: `/messages/${encodeURIComponent(user.username)}`,
          tag: `dm-${user.id}`,
        });
    });
    revalidatePath("/messages", "layout");
  });
}

export async function createObservationAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await userOrThrow();
    const input = observationSchema.parse(formObject(form));
    await createObservation(user.id, input);
    if (input.severity === "urgent") {
      after(async () => {
        const admins = await sql<{ id: number }[]>`
          SELECT id FROM users WHERE status = 'active' AND role = 'admin' AND id <> ${user.id}`;
        await sendPush(
          admins.map((a) => a.id),
          { title: `Urgent: ${CATEGORIES[input.category]}`, body: preview(input.body), url: "/facility", tag: "facility" },
        );
      });
    }
    revalidatePath("/", "layout");
    return { message: "Thanks! Your observation was recorded." };
  });
}

export async function resolveObservationAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await userOrThrow();
    const obsId = id.parse(form.get("id"));
    if (form.get("reopen")) await reopenObservation(obsId);
    else await resolveObservation(obsId, user.id, optionalText(500).parse(form.get("note")));
    revalidatePath("/", "layout");
  });
}

export async function deleteObservationAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await userOrThrow();
    await deleteObservation(id.parse(form.get("id")), user);
    revalidatePath("/", "layout");
  });
}
