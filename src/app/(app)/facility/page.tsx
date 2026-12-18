import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { listObservations } from "@/lib/services/observations";
import { Card, EmptyState, PageHeader, cx } from "@/components/ui";
import { ObservationCard, ObservationForm } from "./observation-ui";

export const metadata: Metadata = { title: "Facility log" };

const FILTERS = [
  { key: "open", label: "Open" },
  { key: "resolved", label: "Resolved" },
  { key: "all", label: "All" },
] as const;

export default async function FacilityPage({ searchParams }: PageProps<"/facility">) {
  const user = await requireUser();
  const sp = await searchParams;
  const filter = FILTERS.find((f) => f.key === sp.show)?.key ?? "open";
  const items = await listObservations(filter);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Facility log"
        description="Report anything about the fish room: tank or hose cleanliness, broken equipment, a dirty area, water problems."
      />
      <Card className="mb-8 p-5">
        <h2 className="mb-4 font-semibold">New observation</h2>
        <ObservationForm />
      </Card>

      <div className="mb-4 inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-sm">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key === "open" ? "/facility" : `/facility?show=${f.key}`}
            className={cx("rounded-md px-3 py-1.5 text-sm font-medium", filter === f.key ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-50")}
          >
            {f.label}
          </Link>
        ))}
      </div>

      {items.length === 0 ? (
        <Card>
          <EmptyState icon={<ClipboardCheck className="h-6 w-6" />} title={filter === "open" ? "No open issues" : "Nothing here yet"}>
            {filter === "open" && "The facility looks good. Thanks, everyone!"}
          </EmptyState>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((o) => (
            <ObservationCard
              key={o.id}
              o={{ ...o, createdAt: o.createdAt.toISOString(), resolvedAt: o.resolvedAt?.toISOString() ?? null }}
              canDelete={user.role === "admin" || o.userId === user.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}
