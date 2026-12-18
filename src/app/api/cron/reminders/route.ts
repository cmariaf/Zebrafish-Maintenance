import { NextResponse, type NextRequest } from "next/server";
import { sql } from "@/lib/db";
import { tankAlerts } from "@/lib/services/alerts";
import { openObservationCount } from "@/lib/services/observations";
import { sendPush } from "@/lib/services/push";

/**
 * Daily reminder push. Vercel Cron calls this once a day (see vercel.json) with
 * "Authorization: Bearer $CRON_SECRET". It can also be called by any other scheduler.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { alerts } = await tankAlerts();
  const overdue = alerts.filter((a) => a.alert.level === "overdue");
  const soon = alerts.filter((a) => a.alert.level === "due_soon");
  const obs = await openObservationCount();

  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const kinds = (list: typeof alerts) => {
    const by = { breed: 0, sac: 0, move: 0 };
    for (const a of list) by[a.alert.kind]++;
    return [
      by.breed && count(by.breed, "breeding"),
      by.sac && count(by.sac, "sac"),
      by.move && count(by.move, "fry move"),
    ]
      .filter(Boolean)
      .join(", ");
  };

  const parts: string[] = [];
  if (overdue.length) parts.push(`Overdue: ${kinds(overdue)}.`);
  if (soon.length) parts.push(`Due this week: ${kinds(soon)}.`);
  if (obs.urgent) parts.push(`${count(obs.urgent, "urgent facility issue")} open.`);

  if (parts.length === 0) return NextResponse.json({ sent: 0, reason: "nothing due" });

  const users = await sql<{ id: number }[]>`SELECT id FROM users WHERE status = 'active' AND notify_reminders`;
  const sent = await sendPush(
    users.map((u) => u.id),
    {
      title: overdue.length ? `${count(overdue.length, "tank task")} overdue` : "Fish tasks coming up",
      body: parts.join(" "),
      url: "/",
      tag: "daily-reminder",
    },
  );
  return NextResponse.json({ sent });
}
