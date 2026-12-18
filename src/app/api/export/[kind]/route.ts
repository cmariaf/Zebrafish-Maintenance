import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { sql } from "@/lib/db";
import { getSettings, labToday } from "@/lib/services/settings";
import { listTanks, withSchedule } from "@/lib/services/tanks";

function csv(rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop spreadsheet formula injection
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

/** CSV exports for backups or analysis: /api/export/tanks.csv and /api/export/breeding.csv */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/export/[kind]">) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { kind } = await ctx.params;
  const settings = await getSettings();
  const today = await labToday(settings);
  let body: string;

  if (kind === "tanks.csv") {
    const tanks = withSchedule(await listTanks({ status: "all" }), settings, today);
    body = csv([
      ["Line", "Tank note", "Stage", "Status", "Birth date", "Last bred", "Last eggs", "Next breed", "Sac date", "Move date", "Notes"],
      ...tanks.map((t) => [
        t.lineName, t.label, t.stage, t.status, t.birthDate, t.lastBredOn, t.lastOutcome,
        t.schedule.nextBreedDate, t.schedule.sacDate, t.schedule.moveDate, t.notes,
      ]),
    ]);
  } else if (kind === "breeding.csv") {
    const rows = await sql<{ lineName: string; label: string; bredOn: string; outcome: string | null; notes: string; userName: string | null }[]>`
      SELECT l.name AS line_name, t.label, e.bred_on, e.outcome, e.notes, u.display_name AS user_name
        FROM breeding_events e JOIN tanks t ON t.id = e.tank_id JOIN fish_lines l ON l.id = t.line_id
        LEFT JOIN users u ON u.id = e.user_id
       ORDER BY e.bred_on DESC, e.id DESC`;
    body = csv([
      ["Date", "Line", "Tank note", "Eggs", "Logged by", "Notes"],
      ...rows.map((r) => [r.bredOn, r.lineName, r.label, r.outcome, r.userName, r.notes]),
    ]);
  } else {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${today}-${kind}"`,
      "Cache-Control": "no-store",
    },
  });
}
