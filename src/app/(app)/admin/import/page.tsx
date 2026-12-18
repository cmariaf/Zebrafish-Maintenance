import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { Card, PageHeader } from "@/components/ui";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Import spreadsheet" };

export default async function ImportPage() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/admin" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Admin
      </Link>
      <PageHeader title="Import spreadsheet" description="Bring in the tanks from your existing Excel tracking sheet." />
      <Card className="mb-6 p-5 text-sm text-slate-600">
        <p className="font-medium text-slate-900">Expected layout (the first sheet is read)</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            A row with the <strong>line name</strong> in column B (e.g. <em>AB</em>, <em>Sox-10</em>), then a header row starting with <em>Adult</em>.
          </li>
          <li>
            One row per tank: <strong>A</strong> tank label · <strong>B</strong> date of birth · <strong>C</strong> last day bred · <strong>F</strong> gave eggs (Yes / Few / No) ·{" "}
            <strong>G</strong> fry date (creates a fry tank).
          </li>
          <li>Next breed, sac and move dates are recalculated by the app. Tanks that were already imported are skipped.</li>
        </ul>
      </Card>
      <ImportForm />
    </div>
  );
}
