import type { Metadata } from "next";
import { Fish } from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { getSettings, labToday } from "@/lib/services/settings";
import { listTanks, withSchedule } from "@/lib/services/tanks";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { BreedForm, type BreedTank } from "./breed-form";

export const metadata: Metadata = { title: "Log breeding" };

export default async function BreedPage({ searchParams }: PageProps<"/breed">) {
  await requireUser();
  const { tank } = await searchParams;
  const settings = await getSettings();
  const today = await labToday(settings);
  const tanks = withSchedule(await listTanks({ status: "active" }), settings, today).filter((t) => t.stage === "adult");
  const focus = Number(tank) || null;

  const rows: BreedTank[] = tanks.map((t) => ({
    id: t.id,
    lineId: t.lineId,
    lineName: t.lineName,
    lineColor: t.lineColor,
    label: t.label,
    birthDate: t.birthDate,
    lastBredOn: t.lastBredOn,
    recentOutcomes: t.recentOutcomes,
    nextBreedDate: t.schedule.nextBreedDate,
    breedAlert: t.schedule.alerts.find((a) => a.kind === "breed")?.level ?? null,
  }));

  return (
    <>
      <PageHeader
        title="Log breeding"
        description="Pick the date, then tap the egg result for each tank you set up. Only tanks with a result are saved."
      />
      {rows.length === 0 ? (
        <Card>
          <EmptyState icon={<Fish className="h-6 w-6" />} title="No adult tanks to breed">
            Fry tanks appear here once they are moved to the adult side.
          </EmptyState>
        </Card>
      ) : (
        <BreedForm tanks={rows} today={today} focusTankId={rows.some((r) => r.id === focus) ? focus : null} />
      )}
    </>
  );
}
