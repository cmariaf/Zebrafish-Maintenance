import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Fish, Sprout, Trash2 } from "lucide-react";
import { deleteBreedingAction } from "@/app/actions/tanks";
import { requireUser } from "@/lib/auth/guards";
import { formatAge, formatDate, relativeDays } from "@/lib/dates";
import { ALERT_TEXT, computeSchedule } from "@/lib/schedule";
import { tankHistory } from "@/lib/services/breeding";
import { getSettings, labToday } from "@/lib/services/settings";
import { getTank, listLines, listTanks, tankName } from "@/lib/services/tanks";
import { ActionButton } from "@/components/form";
import { TankForm } from "@/components/tank-form";
import { Avatar, Badge, Banner, Card, CardHeader, EmptyState, HealthBadge, LineDot, LinkButton, OutcomeBadge, cx } from "@/components/ui";
import { Lifecycle } from "./lifecycle";

export async function generateMetadata({ params }: PageProps<"/tanks/[id]">): Promise<Metadata> {
  const tank = await getTank(Number((await params).id) || 0);
  return { title: tank ? tankName(tank) : "Tank" };
}

export default async function TankPage({ params, searchParams }: PageProps<"/tanks/[id]">) {
  const user = await requireUser();
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const sp = await searchParams;
  const tank = await getTank(id);
  if (!tank) notFound();

  const settings = await getSettings();
  const today = await labToday(settings);
  const schedule = computeSchedule(tank, settings, today);
  const isAdmin = user.role === "admin";
  const [history, children] = await Promise.all([tankHistory(id), listTanks({ status: "all" })]);
  const offspring = children.filter((t) => t.parentTankId === id);
  const [lines, activeTanks] = isAdmin ? await Promise.all([listLines(true), listTanks({ status: "active" })]) : [[], []];
  const logged = Number(sp.logged);

  const keyDates = [
    { label: "Born", value: formatDate(tank.birthDate), sub: `${formatAge(tank.birthDate, today)} old` },
    tank.stage === "fry"
      ? { label: "Move to adult side", value: formatDate(schedule.moveDate), sub: schedule.moveDate ? relativeDays(schedule.moveDate, today) : "", kind: "move" as const }
      : {
          label: "Next breeding",
          value: schedule.nextBreedDate ? formatDate(schedule.nextBreedDate) : "Not bred yet",
          sub: schedule.nextBreedDate ? relativeDays(schedule.nextBreedDate, today) : "Ready when you are",
          kind: "breed" as const,
        },
    { label: "Last bred", value: formatDate(tank.lastBredOn), sub: tank.lastBredOn ? relativeDays(tank.lastBredOn, today) : "" },
    { label: "Sac date", value: formatDate(schedule.sacDate), sub: relativeDays(schedule.sacDate, today), kind: "sac" as const },
  ];

  return (
    <>
      <Link href="/tanks" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> All tanks
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-sm font-medium text-slate-500">
            <LineDot color={tank.lineColor} /> {tank.lineName}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{tankName(tank)}</h1>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tone={tank.stage === "fry" ? "violet" : "brand"}>{tank.stage === "fry" ? "Fry" : "Adult"}</Badge>
            {tank.status !== "active" ? (
              <Badge>
                {tank.status === "sacrificed" ? "Sacrificed" : "Retired"} {formatDate(tank.endedOn)}
              </Badge>
            ) : (
              <HealthBadge health={schedule.health} />
            )}
            {tank.parentTankId && (
              <Link href={`/tanks/${tank.parentTankId}`}>
                <Badge className="hover:bg-slate-200">
                  {tank.parentLabel ? `Parent: ${/^\d+$/.test(tank.parentLabel) ? `Tank ${tank.parentLabel}` : tank.parentLabel}` : "Parent tank"}
                </Badge>
              </Link>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {tank.status === "active" && tank.stage === "adult" && (
            <LinkButton href={`/breed?tank=${tank.id}`}>
              <Fish className="h-4 w-4" /> Log breeding
            </LinkButton>
          )}
          {isAdmin && tank.status === "active" && tank.stage === "adult" && (
            <LinkButton href={`/tanks/new?parent=${tank.id}`} variant="secondary">
              <Sprout className="h-4 w-4" /> New fry tank
            </LinkButton>
          )}
        </div>
      </div>

      {sp.created && <Banner tone="green">Tank created.</Banner>}
      {logged > 0 && <Banner tone="green">Breeding logged. The next breeding date was updated.</Banner>}
      {schedule.alerts.map((a) => (
        <Banner key={a.kind} tone={a.level === "overdue" ? "red" : "amber"}>
          <strong>{ALERT_TEXT[a.kind][a.level]}</strong>: {formatDate(a.date)} ({relativeDays(a.date, today)}).
          {a.kind === "sac" && " Breed, sacrifice, or move these fish to keep the line going."}
        </Banner>
      ))}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {keyDates.map((d) => {
          const alert = "kind" in d ? schedule.alerts.find((a) => a.kind === d.kind) : undefined;
          return (
            <Card key={d.label} className={cx("p-4", alert?.level === "overdue" && "border-rose-200 bg-rose-50/40", alert?.level === "due_soon" && "border-amber-200 bg-amber-50/40")}>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{d.label}</p>
              <p className="mt-1 text-lg font-semibold">{d.value}</p>
              <p className={cx("text-sm", alert?.level === "overdue" ? "text-rose-600" : alert ? "text-amber-700" : "text-slate-500")}>{d.sub}</p>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="overflow-hidden">
            <CardHeader title="Breeding history" description={`${history.length} session${history.length === 1 ? "" : "s"} logged`} />
            {history.length === 0 ? (
              <EmptyState title="No breeding logged for this tank yet" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {history.map((e) => (
                  <li key={e.id} className="flex items-start gap-3 px-5 py-3">
                    <Avatar name={e.userName ?? "?"} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">{formatDate(e.bredOn)}</span>
                        <OutcomeBadge outcome={e.outcome} />
                      </div>
                      <p className="text-xs text-slate-500">by {e.userName ?? "a former member"}</p>
                      {e.notes && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{e.notes}</p>}
                    </div>
                    {(isAdmin || e.userId === user.id) && (
                      <ActionButton
                        action={deleteBreedingAction}
                        fields={{ id: e.id }}
                        variant="ghost"
                        confirm="Delete this breeding entry?"
                        title="Delete entry"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span className="sr-only">Delete entry</span>
                      </ActionButton>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {offspring.length > 0 && (
            <Card>
              <CardHeader title="Offspring tanks" />
              <ul className="divide-y divide-slate-100">
                {offspring.map((o) => (
                  <li key={o.id}>
                    <Link href={`/tanks/${o.id}`} className="flex items-center justify-between px-5 py-3 text-sm hover:bg-slate-50">
                      <span className="font-medium">{tankName(o)}</span>
                      <span className="text-slate-500">
                        Born {formatDate(o.birthDate)} · {o.stage === "fry" ? "Fry" : "Adult"}
                        {o.status !== "active" && ` · ${o.status}`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Notes" />
            <p className="whitespace-pre-wrap break-words px-5 py-4 text-sm text-slate-700">
              {tank.notes || <span className="text-slate-400">No notes.</span>}
            </p>
          </Card>
          {isAdmin && (
            <>
              <Card>
                <CardHeader title="Status" description="Admins only" />
                <div className="p-5">
                  <Lifecycle id={tank.id} stage={tank.stage} status={tank.status} today={today} />
                </div>
              </Card>
              <Card>
                <details>
                  <summary className="cursor-pointer list-none px-5 py-4 font-semibold hover:bg-slate-50">Edit tank details</summary>
                  <div className="border-t border-slate-100 p-5">
                    <TankForm
                      today={today}
                      lines={lines}
                      parents={activeTanks.map((t) => ({ id: t.id, name: tankName(t) }))}
                      values={{
                        id: tank.id,
                        lineId: tank.lineId,
                        label: tank.label,
                        stage: tank.stage,
                        birthDate: tank.birthDate,
                        parentTankId: tank.parentTankId,
                        notes: tank.notes,
                      }}
                    />
                  </div>
                </details>
              </Card>
            </>
          )}
        </div>
      </div>
    </>
  );
}
