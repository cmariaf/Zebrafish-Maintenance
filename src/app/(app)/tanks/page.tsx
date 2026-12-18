import type { Metadata } from "next";
import Link from "next/link";
import { Download, Plus, Tags, Waves } from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { getSettings, labToday } from "@/lib/services/settings";
import { listLines, listTanks, withSchedule } from "@/lib/services/tanks";
import { TankTable } from "@/components/tank-table";
import { Card, CardHeader, EmptyState, LineDot, LinkButton, PageHeader, cx } from "@/components/ui";

export const metadata: Metadata = { title: "Tanks" };

const TABS = [
  { key: "active", label: "Active" },
  { key: "ended", label: "Sacrificed / retired" },
  { key: "all", label: "All" },
] as const;

export default async function TanksPage({ searchParams }: PageProps<"/tanks">) {
  const user = await requireUser();
  const sp = await searchParams;
  const status = TABS.find((t) => t.key === sp.status)?.key ?? "active";
  const lineId = Number(sp.line) || undefined;
  const settings = await getSettings();
  const today = await labToday(settings);
  const [lines, rows] = await Promise.all([listLines(true), listTanks({ status, lineId })]);
  const tanks = withSchedule(rows, settings, today);
  const isAdmin = user.role === "admin";

  const href = (p: { status?: string; line?: number | null }) => {
    const q = new URLSearchParams();
    const s = p.status ?? status;
    const l = p.line === undefined ? lineId : p.line;
    if (s !== "active") q.set("status", s);
    if (l) q.set("line", String(l));
    const qs = q.toString();
    return `/tanks${qs ? `?${qs}` : ""}`;
  };

  const groups = lines
    .map((l) => ({ line: l, tanks: tanks.filter((t) => t.lineId === l.id) }))
    .filter((g) => g.tanks.length > 0);

  return (
    <>
      <PageHeader
        title="Tanks"
        description={`Sac at ${settings.sacAgeMonths} months · breed every ${settings.breedIntervalMonths} month${settings.breedIntervalMonths === 1 ? "" : "s"} · move fry at ${settings.fryMoveMonths} months`}
        action={
          <>
            <a href="/api/export/tanks.csv" className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              <Download className="h-4 w-4" /> CSV
            </a>
            {isAdmin && (
              <>
                <LinkButton href="/tanks/lines" variant="secondary">
                  <Tags className="h-4 w-4" /> Lines
                </LinkButton>
                <LinkButton href="/tanks/new">
                  <Plus className="h-4 w-4" /> New tank
                </LinkButton>
              </>
            )}
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={href({ status: t.key })}
              className={cx(
                "rounded-md px-3 py-1.5 text-sm font-medium",
                status === t.key ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-50",
              )}
            >
              {t.label}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Link
            href={href({ line: null })}
            className={cx("rounded-full border px-3 py-1 text-sm", !lineId ? "border-brand-600 bg-brand-50 text-brand-800" : "border-slate-200 bg-white text-slate-600")}
          >
            All lines
          </Link>
          {lines
            .filter((l) => !l.archived)
            .map((l) => (
              <Link
                key={l.id}
                href={href({ line: l.id })}
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm",
                  lineId === l.id ? "border-brand-600 bg-brand-50 text-brand-800" : "border-slate-200 bg-white text-slate-600",
                )}
              >
                <LineDot color={l.color} /> {l.name}
              </Link>
            ))}
        </div>
      </div>

      {groups.length === 0 ? (
        <Card>
          <EmptyState icon={<Waves className="h-6 w-6" />} title="No tanks here">
            {isAdmin ? "Use “New tank” to add one, or import your spreadsheet from Admin." : "Try another filter."}
          </EmptyState>
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.map(({ line, tanks }) => (
            <Card key={line.id} className="overflow-hidden">
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    <LineDot color={line.color} /> {line.name}
                  </span>
                }
                description={`${tanks.length} tank${tanks.length === 1 ? "" : "s"}`}
              />
              <TankTable tanks={tanks} today={today} />
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
