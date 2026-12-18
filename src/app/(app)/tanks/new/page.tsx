import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { labToday } from "@/lib/services/settings";
import { listLines, listTanks, tankName } from "@/lib/services/tanks";
import { TankForm } from "@/components/tank-form";
import { Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "New tank" };

export default async function NewTankPage({ searchParams }: PageProps<"/tanks/new">) {
  await requireAdmin();
  const sp = await searchParams;
  const [lines, tanks, today] = await Promise.all([listLines(), listTanks({ status: "active" }), labToday()]);
  const parent = tanks.find((t) => t.id === Number(sp.parent));
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={parent ? "New fry tank" : "New tank"} description={parent ? `Clutch from ${tankName(parent)}` : undefined} />
      {lines.length === 0 ? (
        <Card className="p-6 text-sm text-slate-600">
          Add a fish line first.{" "}
          <Link href="/tanks/lines" className="font-medium text-brand-700 hover:underline">
            Manage lines
          </Link>
        </Card>
      ) : (
        <Card className="p-5 sm:p-6">
          <TankForm
            today={today}
            lines={lines}
            parents={tanks.map((t) => ({ id: t.id, name: tankName(t) }))}
            values={{
              lineId: parent?.lineId ?? (lines.length === 1 ? lines[0].id : undefined),
              label: parent ? `Fry from ${parent.label || "unlabeled tank"}` : "",
              stage: parent ? "fry" : "adult",
              birthDate: today,
              parentTankId: parent?.id ?? null,
              notes: "",
            }}
          />
        </Card>
      )}
    </div>
  );
}
