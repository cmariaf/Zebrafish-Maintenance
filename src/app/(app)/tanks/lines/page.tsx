import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { listLines } from "@/lib/services/tanks";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { LineEditor, NewLineForm } from "./line-forms";

export const metadata: Metadata = { title: "Fish lines" };

export default async function LinesPage() {
  await requireAdmin();
  const lines = await listLines(true);
  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/tanks" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Tanks
      </Link>
      <PageHeader title="Fish lines" description="Strains or transgenic lines, e.g. AB, Sox-10, MPEG-GFP." />
      <Card className="mb-6">
        <CardHeader title="Add a line" />
        <div className="p-5">
          <NewLineForm />
        </div>
      </Card>
      <Card>
        <CardHeader title="Lines" description="Archived lines are hidden from the dashboard and filters." />
        {lines.length === 0 ? (
          <EmptyState title="No lines yet" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {lines.map((l) => (
              <li key={l.id} className="p-5">
                <LineEditor line={l} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
