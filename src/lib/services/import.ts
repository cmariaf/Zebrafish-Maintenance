import { sql } from "@/lib/db";
import { fromUTCDate, isISODate } from "@/lib/dates";
import { parseOutcome, type Outcome } from "@/lib/schedule";
import { createTank } from "./tanks";

/**
 * Imports the lab's original "Zebrafish Maintenance" spreadsheet layout:
 *
 *   AB                                         ← a fish line name on its own row
 *   Adult | Last Day Bred | Next Breed Date | Sac | Gave Eggs | Fry | Move Date
 *   1     | 2026-01-06    | 2026-12-02      | …   | Yes       | 2026-10-07 | …
 *
 * Column A is the tank label, B the birth date, C the last breeding date,
 * F the egg result and G the date of a fry clutch from that tank.
 * Computed columns (next breed, sac, move) are ignored: the app recalculates them.
 */

export type Cell = string | number | boolean | Date | null | undefined;

export interface ImportedTank {
  row: number;
  label: string;
  birthDate: string;
  lastBredOn: string | null;
  outcome: Outcome | null;
  fryDate: string | null;
}

export interface ImportedLine {
  name: string;
  tanks: ImportedTank[];
}

export interface ImportPlan {
  lines: ImportedLine[];
  warnings: string[];
}

// Excel stores dates as days since 1899-12-30.
function excelSerialToISO(n: number): string | null {
  if (!Number.isFinite(n) || n < 1 || n > 2_958_465) return null;
  return fromUTCDate(new Date(Math.round((n - 25569) * 86_400_000)));
}

export function cellToDate(cell: Cell): string | null {
  if (cell instanceof Date) return Number.isNaN(cell.getTime()) ? null : fromUTCDate(cell);
  if (typeof cell === "number") return excelSerialToISO(cell);
  if (typeof cell === "string") {
    const s = cell.trim();
    if (isISODate(s)) return s;
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s); // US m/d/yyyy
    if (m) {
      const iso = `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
      return isISODate(iso) ? iso : null;
    }
  }
  return null;
}

function text(cell: Cell): string {
  if (cell === null || cell === undefined) return "";
  if (cell instanceof Date) return "";
  return String(cell).trim();
}

const HEADER_WORDS = ["adult", "last day bred", "next breed date", "sac", "fry", "move date"];

export function parseSheet(rows: Cell[][]): ImportPlan {
  const lines: ImportedLine[] = [];
  const warnings: string[] = [];
  let current: ImportedLine | null = null;

  rows.forEach((row, i) => {
    const rowNo = i + 1;
    const [a, b, c, , , f, g] = row;
    const bText = text(b).toLowerCase();

    if (HEADER_WORDS.includes(bText)) return; // header row

    const birth = cellToDate(b);
    if (!birth) {
      // A line name: text in column B with no date next to it.
      const name = text(b);
      if (name && !cellToDate(c) && name.length <= 60) {
        current = lines.find((l) => l.name.toLowerCase() === name.toLowerCase()) ?? null;
        if (!current) {
          current = { name, tanks: [] };
          lines.push(current);
        }
      }
      return;
    }

    if (!current) {
      warnings.push(`Row ${rowNo}: tank with no fish line above it was skipped.`);
      return;
    }

    const lastBredOn = cellToDate(c);
    const outcomeText = text(f);
    const outcome = parseOutcome(outcomeText);
    if (outcomeText && !outcome) warnings.push(`Row ${rowNo}: egg result "${outcomeText}" was not understood and left blank.`);
    if (lastBredOn && lastBredOn < birth) warnings.push(`Row ${rowNo}: last breeding date is before the birth date.`);

    current.tanks.push({
      row: rowNo,
      label: text(a),
      birthDate: birth,
      lastBredOn,
      outcome,
      fryDate: cellToDate(g),
    });
  });

  return { lines: lines.filter((l) => l.tanks.length > 0), warnings };
}

export interface ImportResult {
  linesCreated: number;
  tanksCreated: number;
  fryCreated: number;
  skipped: number;
}

const DEFAULT_COLORS = ["#0891b2", "#7c3aed", "#db2777", "#ea580c", "#16a34a", "#2563eb", "#ca8a04", "#dc2626"];

/** Writes a parsed plan to the database in one transaction. Tanks that already exist are skipped. */
export async function applyImport(plan: ImportPlan, userId: number): Promise<ImportResult> {
  return sql.begin(async (tx) => {
    const result: ImportResult = { linesCreated: 0, tanksCreated: 0, fryCreated: 0, skipped: 0 };
    let colorIndex = (await tx<{ n: number }[]>`SELECT count(*)::int AS n FROM fish_lines`)[0].n;

    for (const line of plan.lines) {
      let [existing] = await tx<{ id: number }[]>`SELECT id FROM fish_lines WHERE lower(name) = lower(${line.name})`;
      if (!existing) {
        [existing] = await tx<{ id: number }[]>`
          INSERT INTO fish_lines (name, color) VALUES (${line.name}, ${DEFAULT_COLORS[colorIndex++ % DEFAULT_COLORS.length]})
          RETURNING id`;
        result.linesCreated++;
      }
      for (const t of line.tanks) {
        const [dupe] = await tx<{ id: number }[]>`
          SELECT id FROM tanks WHERE line_id = ${existing.id} AND label = ${t.label} AND birth_date = ${t.birthDate}`;
        if (dupe) {
          result.skipped++;
          continue;
        }
        const tankId = await createTank(
          { lineId: existing.id, label: t.label, stage: "adult", birthDate: t.birthDate, parentTankId: null, notes: "" },
          userId,
          tx,
        );
        result.tanksCreated++;
        if (t.lastBredOn) {
          await tx`
            INSERT INTO breeding_events (tank_id, user_id, bred_on, outcome, notes)
            VALUES (${tankId}, ${userId}, ${t.lastBredOn}, ${t.outcome}, 'Imported from spreadsheet')`;
        }
        if (t.fryDate) {
          await createTank(
            {
              lineId: existing.id,
              label: `Fry from ${t.label || "tank"}`,
              stage: "fry",
              birthDate: t.fryDate,
              parentTankId: tankId,
              notes: "Imported from spreadsheet",
            },
            userId,
            tx,
          );
          result.fryCreated++;
        }
      }
    }
    return result;
  }) as Promise<ImportResult>;
}
