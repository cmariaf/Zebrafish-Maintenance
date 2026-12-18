import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatAge, formatDate, relativeDays } from "@/lib/dates";
import type { TankWithSchedule } from "@/lib/services/tanks";
import { Badge, HealthBadge, OutcomeDots, cx } from "./ui";

function DateCell({ date, today, warn }: { date: string | null; today: string; warn?: "overdue" | "due_soon" }) {
  if (!date) return <span className="text-slate-400">—</span>;
  return (
    <span className={cx(warn === "overdue" && "font-medium text-rose-600", warn === "due_soon" && "font-medium text-amber-700")}>
      {formatDate(date)}
      <span className="block text-xs font-normal text-slate-500">{relativeDays(date, today)}</span>
    </span>
  );
}

/** The tank note exactly as written on the tank; empty when there is none. */
export function displayLabel(t: { label: string }) {
  return t.label.trim();
}

/** Tanks as a table on wide screens and as a list of cards on phones. */
export function TankTable({ tanks, today }: { tanks: TankWithSchedule[]; today: string }) {
  const warn = (t: TankWithSchedule, kind: "breed" | "sac" | "move") => t.schedule.alerts.find((a) => a.kind === kind)?.level;
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-2.5 font-medium">Tank note</th>
              <th className="px-3 py-2.5 font-medium">Born</th>
              <th className="px-3 py-2.5 font-medium">Last bred</th>
              <th className="px-3 py-2.5 font-medium">Eggs</th>
              <th className="px-3 py-2.5 font-medium">Next breed / move</th>
              <th className="px-3 py-2.5 font-medium">Sac</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tanks.map((t) => (
              <tr key={t.id} className="group relative hover:bg-slate-50">
                <td className="px-5 py-3">
                  {/* The link covers the whole row, so a tank with no note can still be opened. */}
                  <Link
                    href={`/tanks/${t.id}`}
                    aria-label={displayLabel(t) ? undefined : `Open ${t.lineName} tank born ${formatDate(t.birthDate)}`}
                    className="font-medium text-slate-900 after:absolute after:inset-0 group-hover:text-brand-700"
                  >
                    {displayLabel(t)}
                  </Link>
                  <div className="mt-0.5 flex gap-1">
                    {t.stage === "fry" && <Badge tone="violet">Fry</Badge>}
                    {t.status !== "active" && <Badge>{t.status === "sacrificed" ? "Sacrificed" : "Retired"}</Badge>}
                  </div>
                </td>
                <td className="px-3 py-3">
                  {formatDate(t.birthDate)}
                  <span className="block text-xs text-slate-500">{formatAge(t.birthDate, today)} old</span>
                </td>
                <td className="px-3 py-3">
                  <DateCell date={t.lastBredOn} today={today} />
                </td>
                <td className="px-3 py-3">
                  <OutcomeDots outcomes={t.recentOutcomes} />
                </td>
                <td className="px-3 py-3">
                  {t.stage === "fry" ? (
                    <DateCell date={t.schedule.moveDate} today={today} warn={warn(t, "move")} />
                  ) : t.schedule.nextBreedDate ? (
                    <DateCell date={t.schedule.nextBreedDate} today={today} warn={warn(t, "breed")} />
                  ) : (
                    <span className="text-slate-400">Not bred yet</span>
                  )}
                </td>
                <td className="px-3 py-3">
                  <DateCell date={t.schedule.sacDate} today={today} warn={warn(t, "sac")} />
                </td>
                <td className="px-3 py-3">
                  <HealthBadge health={t.schedule.health} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 md:hidden">
        {tanks.map((t) => {
          const next = t.stage === "fry" ? t.schedule.moveDate : t.schedule.nextBreedDate;
          const nextWarn = warn(t, t.stage === "fry" ? "move" : "breed");
          return (
            <li key={t.id}>
              <Link href={`/tanks/${t.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {displayLabel(t) && <span className="font-medium text-slate-900">{displayLabel(t)}</span>}
                    {t.stage === "fry" && <Badge tone="violet">Fry</Badge>}
                    <HealthBadge health={t.schedule.health} />
                  </div>
                  <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-slate-500">
                    <span>Born {formatDate(t.birthDate)}</span>
                    <span className="flex items-center gap-1.5">
                      Eggs <OutcomeDots outcomes={t.recentOutcomes.slice(0, 3)} />
                    </span>
                    <span className={cx(nextWarn === "overdue" && "text-rose-600", nextWarn === "due_soon" && "text-amber-700")}>
                      {t.stage === "fry" ? "Move" : "Breed"} {next ? relativeDays(next, today) : "—"}
                    </span>
                    <span className={cx(warn(t, "sac") === "overdue" && "text-rose-600", warn(t, "sac") === "due_soon" && "text-amber-700")}>
                      Sac {formatDate(t.schedule.sacDate)}
                    </span>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" />
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
