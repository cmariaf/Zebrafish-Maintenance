import { sql } from "@/lib/db";
import { UserError } from "@/lib/errors";

export const MESSAGE_MAX = 2000;

export interface ChatMessage {
  id: number;
  userId: number | null;
  username: string | null;
  displayName: string | null;
  parentId: number | null;
  body: string;
  createdAt: string;
  deleted: boolean;
  replyCount: number;
}

/** Top-level chat posts, newest last. `afterId` returns only newer posts (for polling). */
export async function listChat(limit = 60): Promise<ChatMessage[]> {
  const rows = await sql<ChatMessage[]>`
    SELECT * FROM (
      SELECT m.id, m.user_id, u.username, u.display_name, m.parent_id,
             CASE WHEN m.deleted_at IS NULL THEN m.body ELSE '' END AS body,
             to_char(m.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS created_at, (m.deleted_at IS NOT NULL) AS deleted,
             (SELECT count(*)::int FROM chat_messages r WHERE r.parent_id = m.id AND r.deleted_at IS NULL) AS reply_count
        FROM chat_messages m LEFT JOIN users u ON u.id = m.user_id
       WHERE m.parent_id IS NULL
       ORDER BY m.id DESC LIMIT ${limit}
    ) x ORDER BY id`;
  return rows;
}

export async function listReplies(parentId: number): Promise<ChatMessage[]> {
  return sql<ChatMessage[]>`
    SELECT m.id, m.user_id, u.username, u.display_name, m.parent_id,
           CASE WHEN m.deleted_at IS NULL THEN m.body ELSE '' END AS body,
           to_char(m.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS created_at, (m.deleted_at IS NOT NULL) AS deleted, 0 AS reply_count
      FROM chat_messages m LEFT JOIN users u ON u.id = m.user_id
     WHERE m.parent_id = ${parentId}
     ORDER BY m.id`;
}

export async function postChat(userId: number, body: string, parentId: number | null): Promise<number> {
  if (parentId !== null) {
    const [p] = await sql<{ parentId: number | null; deletedAt: Date | null }[]>`
      SELECT parent_id, deleted_at FROM chat_messages WHERE id = ${parentId}`;
    if (!p || p.deletedAt) throw new UserError("That message was deleted.");
    if (p.parentId !== null) parentId = p.parentId; // replies stay one level deep
  }
  const [row] = await sql<{ id: number }[]>`
    INSERT INTO chat_messages (user_id, parent_id, body) VALUES (${userId}, ${parentId}, ${body}) RETURNING id`;
  return row.id;
}

export async function deleteChat(id: number, user: { id: number; role: string }): Promise<void> {
  const [row] = await sql<{ userId: number | null }[]>`SELECT user_id FROM chat_messages WHERE id = ${id}`;
  if (!row) return;
  if (user.role !== "admin" && row.userId !== user.id) throw new UserError("You can only delete your own messages.");
  await sql`UPDATE chat_messages SET deleted_at = now() WHERE id = ${id}`;
}

export interface Conversation {
  otherId: number;
  username: string;
  displayName: string;
  lastBody: string;
  lastAt: string;
  lastFromMe: boolean;
  unread: number;
}

export async function listConversations(userId: number): Promise<Conversation[]> {
  return sql<Conversation[]>`
    WITH mine AS (
      SELECT d.*, CASE WHEN d.sender_id = ${userId} THEN d.recipient_id ELSE d.sender_id END AS other_id
        FROM direct_messages d WHERE d.sender_id = ${userId} OR d.recipient_id = ${userId}
    ), last AS (
      SELECT DISTINCT ON (other_id) other_id, body, created_at, sender_id FROM mine ORDER BY other_id, id DESC
    )
    SELECT l.other_id, u.username, u.display_name, l.body AS last_body, to_char(l.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS last_at,
           (l.sender_id = ${userId}) AS last_from_me,
           (SELECT count(*)::int FROM direct_messages d
             WHERE d.sender_id = l.other_id AND d.recipient_id = ${userId} AND d.read_at IS NULL) AS unread
      FROM last l JOIN users u ON u.id = l.other_id
     ORDER BY l.created_at DESC`;
}

export interface DirectMessage {
  id: number;
  senderId: number;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export async function listDirect(userId: number, otherId: number, limit = 200): Promise<DirectMessage[]> {
  return sql<DirectMessage[]>`
    SELECT * FROM (
      SELECT id, sender_id, body, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS created_at, to_char(read_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS read_at
        FROM direct_messages
       WHERE (sender_id = ${userId} AND recipient_id = ${otherId}) OR (sender_id = ${otherId} AND recipient_id = ${userId})
       ORDER BY id DESC LIMIT ${limit}
    ) x ORDER BY id`;
}

export async function markRead(userId: number, otherId: number): Promise<void> {
  await sql`
    UPDATE direct_messages SET read_at = now()
     WHERE recipient_id = ${userId} AND sender_id = ${otherId} AND read_at IS NULL`;
}

export async function sendDirect(senderId: number, recipientId: number, body: string): Promise<number> {
  if (senderId === recipientId) throw new UserError("You can't message yourself.");
  const [r] = await sql<{ status: string }[]>`SELECT status FROM users WHERE id = ${recipientId}`;
  if (!r || r.status !== "active") throw new UserError("That person's account isn't active.");
  const [row] = await sql<{ id: number }[]>`
    INSERT INTO direct_messages (sender_id, recipient_id, body) VALUES (${senderId}, ${recipientId}, ${body}) RETURNING id`;
  return row.id;
}

export async function unreadDirectCount(userId: number): Promise<number> {
  const [row] = await sql<{ n: number }[]>`
    SELECT count(*)::int AS n FROM direct_messages WHERE recipient_id = ${userId} AND read_at IS NULL`;
  return row.n;
}
