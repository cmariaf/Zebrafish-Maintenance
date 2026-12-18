import * as webpush from "web-push";
import { sql } from "@/lib/db";
import { pushConfig } from "@/lib/config";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

let configured = false;
function setup(): boolean {
  const cfg = pushConfig();
  if (!cfg) return false;
  if (!configured) {
    webpush.setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);
    configured = true;
  }
  return true;
}

export async function saveSubscription(
  userId: number,
  sub: { endpoint: string; keys: { p256dh: string; auth: string } },
): Promise<void> {
  await sql`
    INSERT INTO push_subscriptions (user_id, endpoint, p256dh, auth)
    VALUES (${userId}, ${sub.endpoint}, ${sub.keys.p256dh}, ${sub.keys.auth})
    ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth`;
}

export async function removeSubscription(userId: number, endpoint: string): Promise<void> {
  await sql`DELETE FROM push_subscriptions WHERE user_id = ${userId} AND endpoint = ${endpoint}`;
}

/** Sends to every device of the given users. Failures never throw; dead subscriptions are removed. */
export async function sendPush(userIds: number[], payload: PushPayload): Promise<number> {
  if (userIds.length === 0 || !setup()) return 0;
  const subs = await sql<{ id: number; endpoint: string; p256dh: string; auth: string }[]>`
    SELECT s.id, s.endpoint, s.p256dh, s.auth FROM push_subscriptions s JOIN users u ON u.id = s.user_id
     WHERE s.user_id = ANY(${userIds}::int[]) AND u.status = 'active'`;
  const body = JSON.stringify(payload);
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
          TTL: 60 * 60 * 24,
        });
        sent++;
      } catch (err) {
        const code = (err as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await sql`DELETE FROM push_subscriptions WHERE id = ${s.id}`;
        else console.error("Push failed", code, (err as Error).message);
      }
    }),
  );
  return sent;
}
