import { sql } from "@/lib/db";
import { UserError } from "@/lib/errors";

import { CATEGORIES, SEVERITIES, type Category, type Severity } from "@/lib/observation-types";

export { CATEGORIES, SEVERITIES, type Category, type Severity };

export interface Observation {
  id: number;
  userId: number | null;
  userName: string | null;
  category: Category;
  severity: Severity;
  body: string;
  status: "open" | "resolved";
  resolvedByName: string | null;
  resolvedAt: Date | null;
  resolutionNote: string;
  createdAt: Date;
}

export async function createObservation(
  userId: number,
  input: { category: Category; severity: Severity; body: string },
): Promise<number> {
  const [row] = await sql<{ id: number }[]>`
    INSERT INTO observations (user_id, category, severity, body)
    VALUES (${userId}, ${input.category}, ${input.severity}, ${input.body}) RETURNING id`;
  return row.id;
}

export async function listObservations(status: "open" | "resolved" | "all", limit = 100): Promise<Observation[]> {
  return sql<Observation[]>`
    SELECT o.id, o.user_id, u.display_name AS user_name, o.category, o.severity, o.body, o.status,
           r.display_name AS resolved_by_name, o.resolved_at, o.resolution_note, o.created_at
      FROM observations o
      LEFT JOIN users u ON u.id = o.user_id
      LEFT JOIN users r ON r.id = o.resolved_by
     WHERE ${status}::text = 'all' OR o.status = ${status}
     ORDER BY (o.status = 'open') DESC, (o.severity = 'urgent') DESC, o.created_at DESC
     LIMIT ${limit}`;
}

export async function resolveObservation(id: number, userId: number, note: string): Promise<void> {
  const res = await sql`
    UPDATE observations SET status = 'resolved', resolved_by = ${userId}, resolved_at = now(), resolution_note = ${note}
     WHERE id = ${id} AND status = 'open'`;
  if (res.count === 0) throw new UserError("This observation is already resolved.");
}

export async function reopenObservation(id: number): Promise<void> {
  await sql`
    UPDATE observations SET status = 'open', resolved_by = NULL, resolved_at = NULL, resolution_note = ''
     WHERE id = ${id}`;
}

export async function deleteObservation(id: number, user: { id: number; role: string }): Promise<void> {
  const [row] = await sql<{ userId: number | null }[]>`SELECT user_id FROM observations WHERE id = ${id}`;
  if (!row) return;
  if (user.role !== "admin" && row.userId !== user.id) throw new UserError("You can only delete your own observations.");
  await sql`DELETE FROM observations WHERE id = ${id}`;
}

export async function openObservationCount(): Promise<{ total: number; urgent: number }> {
  const [row] = await sql<{ total: number; urgent: number }[]>`
    SELECT count(*)::int AS total, count(*) FILTER (WHERE severity = 'urgent')::int AS urgent
      FROM observations WHERE status = 'open'`;
  return row;
}
