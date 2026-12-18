import { sql } from "@/lib/db";
import { todayIn } from "@/lib/dates";
import type { ScheduleRules } from "@/lib/schedule";

export interface Settings extends ScheduleRules {
  labName: string;
  timezone: string;
}

export async function getSettings(): Promise<Settings> {
  const [row] = await sql<Settings[]>`
    SELECT lab_name, timezone, breed_interval_months, sac_age_months, fry_move_months, due_soon_days
      FROM settings WHERE id = 1`;
  return row;
}

export async function updateSettings(s: Settings): Promise<void> {
  await sql`
    UPDATE settings SET lab_name = ${s.labName}, timezone = ${s.timezone},
           breed_interval_months = ${s.breedIntervalMonths}, sac_age_months = ${s.sacAgeMonths},
           fry_move_months = ${s.fryMoveMonths}, due_soon_days = ${s.dueSoonDays}
     WHERE id = 1`;
}

/** Today's date in the lab's time zone. */
export async function labToday(settings?: Settings): Promise<string> {
  const s = settings ?? (await getSettings());
  return todayIn(s.timezone);
}
