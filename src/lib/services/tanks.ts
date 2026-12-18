import { sql, type Db } from "@/lib/db";
import { UserError } from "@/lib/errors";
import { computeSchedule, type Outcome, type Stage, type TankSchedule, type TankStatus } from "@/lib/schedule";
import type { Settings } from "./settings";

export interface FishLine {
  id: number;
  name: string;
  description: string;
  color: string;
  archived: boolean;
  activeTanks: number;
}

export interface TankRow {
  id: number;
  lineId: number;
  lineName: string;
  lineColor: string;
  label: string;
  stage: Stage;
  status: TankStatus;
  birthDate: string;
  parentTankId: number | null;
  parentLabel: string | null;
  notes: string;
  movedToAdultOn: string | null;
  endedOn: string | null;
  lastBredOn: string | null;
  lastOutcome: Outcome | null;
  /** Up to 5 most recent outcomes, newest first. */
  recentOutcomes: (Outcome | null)[];
  breedCount: number;
}

export interface TankWithSchedule extends TankRow {
  schedule: TankSchedule;
}

/** Human-readable tank name, e.g. "AB · Tank 2" or "Sox-10 · Fry (Jul 8)". */
export function tankName(t: Pick<TankRow, "lineName" | "label" | "stage" | "id">): string {
  const label = t.label.trim();
  if (!label) return `${t.lineName} · Unlabeled tank`;
  return /^\d+$/.test(label) ? `${t.lineName} · Tank ${label}` : `${t.lineName} · ${label}`;
}

export async function listLines(includeArchived = false): Promise<FishLine[]> {
  return sql<FishLine[]>`
    SELECT l.id, l.name, l.description, l.color, l.archived,
           (SELECT count(*)::int FROM tanks t WHERE t.line_id = l.id AND t.status = 'active') AS active_tanks
      FROM fish_lines l
     WHERE ${includeArchived}::boolean OR NOT l.archived
     ORDER BY l.archived, lower(l.name)`;
}

export interface LineInput {
  name: string;
  description: string;
  color: string;
}

export async function createLine(input: LineInput): Promise<number> {
  try {
    const [row] = await sql<{ id: number }[]>`
      INSERT INTO fish_lines (name, description, color) VALUES (${input.name}, ${input.description}, ${input.color})
      RETURNING id`;
    return row.id;
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new UserError("A line with that name already exists.", "name");
    throw e;
  }
}

export async function updateLine(id: number, input: LineInput & { archived: boolean }): Promise<void> {
  try {
    const res = await sql`
      UPDATE fish_lines SET name = ${input.name}, description = ${input.description}, color = ${input.color},
             archived = ${input.archived}
       WHERE id = ${id}`;
    if (res.count === 0) throw new UserError("That line no longer exists.");
  } catch (e) {
    if ((e as { code?: string }).code === "23505") throw new UserError("A line with that name already exists.", "name");
    throw e;
  }
}

export interface TankFilter {
  status?: "active" | "ended" | "all";
  lineId?: number;
  ids?: number[];
}

export async function listTanks(filter: TankFilter = {}): Promise<TankRow[]> {
  const status = filter.status ?? "active";
  const lineId = filter.lineId ?? null;
  const ids = filter.ids ?? null;
  return sql<TankRow[]>`
    SELECT t.id, t.line_id, l.name AS line_name, l.color AS line_color, t.label, t.stage, t.status,
           t.birth_date, t.parent_tank_id, p.label AS parent_label, t.notes, t.moved_to_adult_on, t.ended_on,
           b.last_bred_on, b.last_outcome, COALESCE(b.recent_outcomes, '{}') AS recent_outcomes,
           COALESCE(b.breed_count, 0)::int AS breed_count
      FROM tanks t
      JOIN fish_lines l ON l.id = t.line_id
      LEFT JOIN tanks p ON p.id = t.parent_tank_id
      LEFT JOIN LATERAL (
        SELECT max(e.bred_on) AS last_bred_on,
               (array_agg(e.outcome ORDER BY e.bred_on DESC, e.id DESC))[1] AS last_outcome,
               (array_agg(e.outcome ORDER BY e.bred_on DESC, e.id DESC))[1:5] AS recent_outcomes,
               count(*) AS breed_count
          FROM breeding_events e WHERE e.tank_id = t.id
      ) b ON true
     WHERE (${status}::text = 'all' OR (${status}::text = 'active' AND t.status = 'active') OR (${status}::text = 'ended' AND t.status <> 'active'))
       AND (${lineId}::int IS NULL OR t.line_id = ${lineId})
       AND (${ids}::int[] IS NULL OR t.id = ANY(${ids}::int[]))
     -- Grouped like the spreadsheet: by line, adults before fry, then by birth cohort and tank number.
     ORDER BY lower(l.name), t.stage, t.birth_date, (t.label ~ '^[0-9]+$') DESC,
              CASE WHEN t.label ~ '^[0-9]+$' THEN t.label::numeric END, t.label, t.id`;
}

export function withSchedule(tanks: TankRow[], settings: Settings, today: string): TankWithSchedule[] {
  return tanks.map((t) => ({ ...t, schedule: computeSchedule(t, settings, today) }));
}

export async function getTank(id: number): Promise<TankRow | null> {
  const [t] = await listTanks({ status: "all", ids: [id] });
  return t ?? null;
}

export interface TankInput {
  lineId: number;
  label: string;
  stage: Stage;
  birthDate: string;
  parentTankId: number | null;
  notes: string;
}

async function assertLine(db: Db, lineId: number) {
  const [l] = await db<{ id: number }[]>`SELECT id FROM fish_lines WHERE id = ${lineId}`;
  if (!l) throw new UserError("Choose a fish line.", "lineId");
}

export async function createTank(input: TankInput, userId: number | null, db: Db = sql): Promise<number> {
  await assertLine(db, input.lineId);
  const [row] = await db<{ id: number }[]>`
    INSERT INTO tanks (line_id, label, stage, birth_date, parent_tank_id, notes, created_by)
    VALUES (${input.lineId}, ${input.label}, ${input.stage}, ${input.birthDate}, ${input.parentTankId},
            ${input.notes}, ${userId})
    RETURNING id`;
  return row.id;
}

export async function updateTank(id: number, input: TankInput): Promise<void> {
  await assertLine(sql, input.lineId);
  if (input.parentTankId === id) throw new UserError("A tank can't be its own parent.", "parentTankId");
  const res = await sql`
    UPDATE tanks SET line_id = ${input.lineId}, label = ${input.label}, stage = ${input.stage},
           birth_date = ${input.birthDate}, parent_tank_id = ${input.parentTankId}, notes = ${input.notes},
           updated_at = now()
     WHERE id = ${id}`;
  if (res.count === 0) throw new UserError("That tank no longer exists.");
}

export async function moveToAdult(id: number, on: string): Promise<void> {
  const res = await sql`
    UPDATE tanks SET stage = 'adult', moved_to_adult_on = ${on}, updated_at = now()
     WHERE id = ${id} AND stage = 'fry' AND status = 'active'`;
  if (res.count === 0) throw new UserError("Only active fry tanks can be moved to the adult side.");
}

export async function endTank(id: number, status: "sacrificed" | "retired", on: string): Promise<void> {
  const res = await sql`
    UPDATE tanks SET status = ${status}, ended_on = ${on}, updated_at = now()
     WHERE id = ${id} AND status = 'active'`;
  if (res.count === 0) throw new UserError("This tank is not active.");
}

export async function reactivateTank(id: number): Promise<void> {
  const res = await sql`
    UPDATE tanks SET status = 'active', ended_on = NULL, updated_at = now() WHERE id = ${id} AND status <> 'active'`;
  if (res.count === 0) throw new UserError("This tank is already active.");
}

export async function deleteTank(id: number): Promise<void> {
  await sql`DELETE FROM tanks WHERE id = ${id}`;
}
