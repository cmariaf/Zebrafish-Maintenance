import { sql } from "@/lib/db";
import { UserError } from "@/lib/errors";
import type { Outcome } from "@/lib/schedule";

export interface BreedingEntry {
  tankId: number;
  outcome: Outcome;
  notes: string;
}

export interface BreedingEvent {
  id: number;
  tankId: number;
  bredOn: string;
  outcome: Outcome | null;
  notes: string;
  userId: number | null;
  userName: string | null;
  createdAt: Date;
  lineName: string;
  lineColor: string;
  label: string;
  stage: "adult" | "fry";
}

/** Records one breeding session (several tanks on the same day) in one transaction. */
export async function logBreeding(userId: number, bredOn: string, entries: BreedingEntry[]): Promise<number> {
  if (entries.length === 0) throw new UserError("Pick an egg result for at least one tank.");
  const ids = [...new Set(entries.map((e) => e.tankId))];
  if (ids.length !== entries.length) throw new UserError("Each tank can only be listed once.");
  return sql.begin(async (tx) => {
    const tanks = await tx<{ id: number; stage: string; status: string; birthDate: string }[]>`
      SELECT id, stage, status, birth_date FROM tanks WHERE id = ANY(${ids}::int[]) FOR UPDATE`;
    if (tanks.length !== ids.length) throw new UserError("One of the tanks no longer exists. Reload the page.");
    for (const t of tanks) {
      if (t.status !== "active") throw new UserError("One of the tanks is no longer active. Reload the page.");
      if (t.stage !== "adult") throw new UserError("Fry tanks can't be bred. Move them to the adult side first.");
      if (bredOn < t.birthDate) throw new UserError("The breeding date is before one of the tanks' birth date.");
    }
    for (const e of entries) {
      await tx`
        INSERT INTO breeding_events (tank_id, user_id, bred_on, outcome, notes)
        VALUES (${e.tankId}, ${userId}, ${bredOn}, ${e.outcome}, ${e.notes})`;
    }
    return entries.length;
  }) as Promise<number>;
}

const eventColumns = () => sql`
  e.id, e.tank_id, e.bred_on, e.outcome, e.notes, e.user_id, u.display_name AS user_name, e.created_at,
  l.name AS line_name, l.color AS line_color, t.label, t.stage`;

export async function tankHistory(tankId: number): Promise<BreedingEvent[]> {
  return sql<BreedingEvent[]>`
    SELECT ${eventColumns()}
      FROM breeding_events e JOIN tanks t ON t.id = e.tank_id JOIN fish_lines l ON l.id = t.line_id
      LEFT JOIN users u ON u.id = e.user_id
     WHERE e.tank_id = ${tankId}
     ORDER BY e.bred_on DESC, e.id DESC`;
}

export async function recentBreeding(limit = 10): Promise<BreedingEvent[]> {
  return sql<BreedingEvent[]>`
    SELECT ${eventColumns()}
      FROM breeding_events e JOIN tanks t ON t.id = e.tank_id JOIN fish_lines l ON l.id = t.line_id
      LEFT JOIN users u ON u.id = e.user_id
     ORDER BY e.bred_on DESC, e.id DESC
     LIMIT ${limit}`;
}

/** Members can delete their own entries (e.g. a typo); admins can delete any. */
export async function deleteBreedingEvent(id: number, user: { id: number; role: string }): Promise<number> {
  const [row] = await sql<{ tankId: number; userId: number | null }[]>`
    SELECT tank_id, user_id FROM breeding_events WHERE id = ${id}`;
  if (!row) throw new UserError("That entry was already deleted.");
  if (user.role !== "admin" && row.userId !== user.id) throw new UserError("You can only delete your own entries.");
  await sql`DELETE FROM breeding_events WHERE id = ${id}`;
  return row.tankId;
}
