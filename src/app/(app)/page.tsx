import Link from "next/link";
import { AlertTriangle, CalendarClock, ClipboardList, Fish, Plus, Sprout, Upload } from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { formatDate, relativeDays } from "@/lib/dates";
import { ALERT_TEXT } from "@/lib/schedule";
import { tankAlerts } from "@/lib/services/alerts";
import { recentBreeding } from "@/lib/services/breeding";
import { openObservationCount } from "@/lib/services/observations";
import { listLines, tankName } from "@/lib/services/tanks";
import { TankTable } from "@/components/tank-table";
import { Avatar, Banner, Card, CardHeader, EmptyState, LineDot, LinkButton, OutcomeBadge, cx } from "@/components/ui";

function greeting(timeZone: string) {
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone }).format(new Date()));
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage({ searchParams }: PageProps<"/">) {
  const user = await requireUser();
  const { logged } = await searchParams;
  const [{ settings, today, tanks, alerts }, recent, obs, lines] = await Promise.all([
    tankAlerts(),
    recentBreeding(8),
    openObservationCount(),
    listLines(),
  ]);
  const overdue = alerts.filter((a) => a.alert.level === "overdue");
  const dueSoon = alerts.filter((a) => a.alert.level === "due_soon");
  const fryToMove = alerts.filter((a) => a.alert.kind === "move").length;
  const isAdmin = user.role === "admin";
  const loggedCount = Number(logged);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">{formatDate(today)}</p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {greeting(settings.timezone)}, {user.displayName.split(" ")[0]}
          </h1>
        </div>
        <LinkButton href="/breed">
          <Fish className="h-4 w-4" /> Log breeding
        </LinkButton>
      </div>

      {loggedCount > 0 && (
        <Banner tone="green">
          Logged breeding for {loggedCount} tank{loggedCount === 1 ? "" : "s"}. Next breed dates were updated.
        </Banner>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Overdue" value={overdue.length} icon={AlertTriangle} tone={overdue.length ? "red" : "slate"} href="#attention" />
        <Stat
          label={`Due in ${settings.dueSoonDays} days`}
          value={dueSoon.length}
          icon={CalendarClock}
          tone={dueSoon.length ? "amber" : "slate"}
          href="#attention"
        />
        <Stat label="Fry to move" value={fryToMove} icon={Sprout} tone={fryToMove ? "violet" : "slate"} href="#attention" />
        <Stat
          label="Open facility issues"
          value={obs.total}
          icon={ClipboardList}
          tone={obs.urgent ? "red" : obs.total ? "amber" : "slate"}
          href="/facility"
        />
      </div>

      {lines.length === 0 ? (
        <Card>
          <EmptyState icon={<Fish className="h-6 w-6" />} title="No fish lines yet">
            {isAdmin ? (
              <>
                <p>Add your fish lines and tanks, or import your existing spreadsheet.</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <LinkButton href="/admin/import" variant="primary">
                    <Upload className="h-4 w-4" /> Import spreadsheet
                  </LinkButton>
                  <LinkButton href="/tanks/lines" variant="secondary">
                    <Plus className="h-4 w-4" /> Add a line
                  </LinkButton>
                </div>
              </>
            ) : (
              <p>An admin needs to add the lab&apos;s fish lines and tanks first.</p>
            )}
          </EmptyState>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card id="attention" className="scroll-mt-24 lg:col-span-2">
            <CardHeader title="Needs attention" description="Tanks that are overdue or due soon" />
            {alerts.length === 0 ? (
              <EmptyState title="Everything is on schedule 🎉">No tank needs breeding, moving or sacrificing this week.</EmptyState>
            ) : (
              <ul className="divide-y divide-slate-100">
                {alerts.slice(0, 12).map(({ tank, alert }) => (
                  <li key={`${tank.id}-${alert.kind}`}>
                    <Link href={`/tanks/${tank.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                      <span
                        className={cx(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                          alert.level === "overdue" ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600",
                        )}
                      >
                        {alert.kind === "move" ? <Sprout className="h-5 w-5" /> : alert.kind === "sac" ? <AlertTriangle className="h-5 w-5" /> : <Fish className="h-5 w-5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-slate-900">{tankName(tank)}</p>
                        <p className="text-xs text-slate-500">
                          {ALERT_TEXT[alert.kind][alert.level]} · born {formatDate(tank.birthDate)}
                        </p>
                      </div>
                      <div className="text-right text-sm">
                        <p className={alert.level === "overdue" ? "font-medium text-rose-600" : "font-medium text-amber-700"}>
                          {relativeDays(alert.date, today)}
                        </p>
                        <p className="text-xs text-slate-500">{formatDate(alert.date)}</p>
                      </div>
                    </Link>
                  </li>
                ))}
                {alerts.length > 12 && (
                  <li className="px-5 py-3 text-center text-sm text-slate-500">and {alerts.length - 12} more. See the tanks below.</li>
                )}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Recent breeding" />
            {recent.length === 0 ? (
              <EmptyState title="No breeding logged yet" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {recent.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 px-5 py-3">
                    <Avatar name={e.userName ?? "?"} size="sm" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/tanks/${e.tankId}`} className="block truncate text-sm font-medium hover:text-brand-700">
                        {tankName({ lineName: e.lineName, label: e.label, stage: e.stage, id: e.tankId })}
                      </Link>
                      <p className="truncate text-xs text-slate-500">
                        {e.userName ?? "Unknown"} · {relativeDays(e.bredOn, today)}
                      </p>
                    </div>
                    <OutcomeBadge outcome={e.outcome} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {lines.map((line) => {
            const lineTanks = tanks.filter((t) => t.lineId === line.id);
            return (
              <Card key={line.id} className="overflow-hidden lg:col-span-3">
                <CardHeader
                  title={
                    <span className="flex items-center gap-2">
                      <LineDot color={line.color} /> {line.name}
                    </span>
                  }
                  description={line.description || `${lineTanks.length} active tank${lineTanks.length === 1 ? "" : "s"}`}
                  action={
                    <Link href={`/tanks?line=${line.id}`} className="text-sm font-medium text-brand-700 hover:underline">
                      View all
                    </Link>
                  }
                />
                {lineTanks.length === 0 ? (
                  <EmptyState title="No active tanks in this line" />
                ) : (
                  <TankTable tanks={lineTanks} today={today} />
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
  tone,
  href,
}: {
  label: string;
  value: number;
  icon: typeof Fish;
  tone: "red" | "amber" | "violet" | "slate";
  href: string;
}) {
  const tones = {
    red: "bg-rose-50 text-rose-600",
    amber: "bg-amber-50 text-amber-600",
    violet: "bg-violet-50 text-violet-600",
    slate: "bg-slate-100 text-slate-500",
  };
  return (
    <Link href={href} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 hover:shadow">
      <div className="flex items-center justify-between">
        <span className={cx("rounded-lg p-2", tones[tone])}>
          <Icon className="h-5 w-5" />
        </span>
        <span className="text-3xl font-bold tabular-nums text-slate-900">{value}</span>
      </div>
      <p className="mt-2 text-sm text-slate-500">{label}</p>
    </Link>
  );
}
