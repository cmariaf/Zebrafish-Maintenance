import { sql } from "@/lib/db";
import { formatDate, relativeDays } from "@/lib/dates";
import { ALERT_TEXT, type AlertLevel } from "@/lib/schedule";
import { getSettings, labToday } from "./settings";
import { listTanks, tankName, withSchedule } from "./tanks";
import { openObservationCount } from "./observations";

export interface BellItem {
  id: string;
  level: AlertLevel | "info";
  title: string;
  detail: string;
  href: string;
}

export interface BellData {
  items: BellItem[];
  /** Number shown on the bell. */
  count: number;
  overdue: number;
  dueSoon: number;
  unreadMessages: number;
}

export async function tankAlerts() {
  const settings = await getSettings();
  const today = await labToday(settings);
  const tanks = withSchedule(await listTanks({ status: "active" }), settings, today);
  const alerts = tanks.flatMap((t) => t.schedule.alerts.map((a) => ({ tank: t, alert: a })));
  alerts.sort((a, b) => a.alert.daysLeft - b.alert.daysLeft);
  return { settings, today, tanks, alerts };
}

export async function bellFor(user: { id: number; role: string }): Promise<BellData> {
  const { today, alerts } = await tankAlerts();
  const items: BellItem[] = [];

  const dms = await sql<{ username: string; displayName: string; n: number }[]>`
    SELECT u.username, u.display_name, count(*)::int AS n
      FROM direct_messages d JOIN users u ON u.id = d.sender_id
     WHERE d.recipient_id = ${user.id} AND d.read_at IS NULL
     GROUP BY u.username, u.display_name ORDER BY max(d.id) DESC`;
  for (const d of dms) {
    items.push({
      id: `dm-${d.username}`,
      level: "info",
      title: `${d.n} new message${d.n === 1 ? "" : "s"} from ${d.displayName}`,
      detail: "Direct message",
      href: `/messages/${encodeURIComponent(d.username)}`,
    });
  }

  if (user.role === "admin") {
    const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM users WHERE status = 'pending'`;
    if (n > 0)
      items.push({
        id: "pending-users",
        level: "info",
        title: `${n} account${n === 1 ? "" : "s"} waiting for approval`,
        detail: "Admin",
        href: "/admin",
      });
  }

  const obs = await openObservationCount();
  if (obs.urgent > 0)
    items.push({
      id: "urgent-obs",
      level: "overdue",
      title: `${obs.urgent} urgent facility issue${obs.urgent === 1 ? "" : "s"}`,
      detail: "Facility log",
      href: "/facility",
    });

  for (const { tank, alert } of alerts) {
    items.push({
      id: `tank-${tank.id}-${alert.kind}`,
      level: alert.level,
      title: `${ALERT_TEXT[alert.kind][alert.level]}: ${tankName(tank)}`,
      detail: `${formatDate(alert.date)} (${relativeDays(alert.date, today)}) · born ${formatDate(tank.birthDate)}`,
      href: `/tanks/${tank.id}`,
    });
  }

  const overdue = alerts.filter((a) => a.alert.level === "overdue").length;
  const dueSoon = alerts.length - overdue;
  const unreadMessages = dms.reduce((s, d) => s + d.n, 0);
  const pending = items.find((i) => i.id === "pending-users") ? 1 : 0;
  return {
    items,
    count: overdue + unreadMessages + pending + (obs.urgent > 0 ? 1 : 0),
    overdue,
    dueSoon,
    unreadMessages,
  };
}
