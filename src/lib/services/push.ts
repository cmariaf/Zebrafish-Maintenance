import * as webpush from "web-push";
import { sql } from "@/lib/db";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
  subject: string;
}

/**
 * The push notification keys. Uses VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY when
 * they are set; otherwise the app creates a key pair once and keeps it in the
 * database, so no one has to generate keys by hand.
 */
export async function getVapidKeys(): Promise<VapidKeys> {
  let publicKey = process.env.VAPID_PUBLIC_KEY;
  let privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    let [row] = await sql<{ vapidPublicKey: string | null; vapidPrivateKey: string | null }[]>`
      SELECT vapid_public_key, vapid_private_key FROM settings WHERE id = 1`;
    if (!row.vapidPublicKey || !row.vapidPrivateKey) {
      const keys = webpush.generateVAPIDKeys();
      // Only the first request to get here saves its keys; others read them back.
      await sql`
        UPDATE settings SET vapid_public_key = ${keys.publicKey}, vapid_private_key = ${keys.privateKey}
         WHERE id = 1 AND (vapid_public_key IS NULL OR vapid_private_key IS NULL)`;
      [row] = await sql<{ vapidPublicKey: string | null; vapidPrivateKey: string | null }[]>`
        SELECT vapid_public_key, vapid_private_key FROM settings WHERE id = 1`;
    }
    publicKey = row.vapidPublicKey!;
    privateKey = row.vapidPrivateKey!;
  }
  let subject = process.env.VAPID_SUBJECT;
  if (!subject) {
    // Push services want a contact address: use the first admin's email.
    const [admin] = await sql<{ email: string }[]>`
      SELECT email FROM users WHERE role = 'admin' AND status = 'active' ORDER BY id LIMIT 1`;
    subject = `mailto:${admin?.email ?? "admin@example.com"}`;
  }
  return { publicKey, privateKey, subject };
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
  if (userIds.length === 0) return 0;
  const vapid = await getVapidKeys();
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
          vapidDetails: vapid,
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
