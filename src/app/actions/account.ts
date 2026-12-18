"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction, type ActionState } from "@/lib/action";
import { userOrThrow } from "@/lib/auth/guards";
import { removeSubscription, saveSubscription, sendPush } from "@/lib/services/push";
import { updateProfile } from "@/lib/services/users";
import { checkbox, formObject, requiredText } from "@/lib/validation";

const profileSchema = z.object({
  displayName: requiredText(60, "Enter your name."),
  notifyReminders: checkbox,
  notifyDms: checkbox,
  notifyChat: checkbox,
});

export async function profileAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await userOrThrow();
    await updateProfile(user.id, profileSchema.parse(formObject(form)));
    revalidatePath("/", "layout");
    return { message: "Saved." };
  });
}

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2000).startsWith("https://"),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export async function subscribePushAction(sub: unknown): Promise<ActionState> {
  return runAction(async () => {
    const user = await userOrThrow();
    await saveSubscription(user.id, subscriptionSchema.parse(sub));
  });
}

export async function unsubscribePushAction(endpoint: string): Promise<ActionState> {
  return runAction(async () => {
    const user = await userOrThrow();
    await removeSubscription(user.id, z.string().max(2000).parse(endpoint));
  });
}

export async function testPushAction(): Promise<ActionState> {
  return runAction(async () => {
    const user = await userOrThrow();
    const sent = await sendPush([user.id], {
      title: "Notifications are on 🐟",
      body: "You'll get reminders and messages on this device.",
      url: "/account",
      tag: "test",
    });
    if (sent === 0) return { ok: false, error: "No notification could be sent. Try turning notifications off and on again." };
    return { message: `Test notification sent to ${sent} device${sent === 1 ? "" : "s"}.` };
  });
}
