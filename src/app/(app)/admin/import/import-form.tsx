"use client";

import Link from "next/link";
import { CheckCircle2, FileSpreadsheet } from "lucide-react";
import { importAction } from "@/app/actions/admin";
import { ActionForm, Field, Input, SubmitButton } from "@/components/form";
import { Banner, Card, CardHeader, OutcomeBadge, buttonClass } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import type { ImportPlan, ImportResult } from "@/lib/services/import";

export function ImportForm() {
  return (
    <ActionForm action={importAction} className="space-y-6">
      {(state) => {
        const plan = state.data?.plan as ImportPlan | undefined;
        const result = state.data?.result as ImportResult | undefined;
        const tankCount = plan?.lines.reduce((n, l) => n + l.tanks.length, 0) ?? 0;
        return (
          <>
            {result ? (
              <Card className="p-6 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
                <h2 className="mt-3 text-lg font-semibold">Import finished</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {result.linesCreated} new line{result.linesCreated === 1 ? "" : "s"} · {result.tanksCreated} tank{result.tanksCreated === 1 ? "" : "s"} ·{" "}
                  {result.fryCreated} fry tank{result.fryCreated === 1 ? "" : "s"}
                  {result.skipped > 0 && ` · ${result.skipped} already existed and were skipped`}
                </p>
                <Link href="/tanks" className={buttonClass("primary", "md", "mt-5")}>
                  View tanks
                </Link>
              </Card>
            ) : (
              <Card className="p-5">
                <Field label="Excel file (.xlsx)" name="file">
                  <Input name="file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required className="file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand-700" />
                </Field>
                <div className="mt-4 flex flex-wrap gap-2">
                  <SubmitButton name="mode" value="preview" variant={plan ? "secondary" : "primary"} pendingText="Reading…">
                    <FileSpreadsheet className="h-4 w-4" /> Preview
                  </SubmitButton>
                  {plan && (
                    <SubmitButton name="mode" value="commit" pendingText="Importing…">
                      Import {tankCount} tank{tankCount === 1 ? "" : "s"}
                    </SubmitButton>
                  )}
                </div>
              </Card>
            )}

            {plan && !result && (
              <>
                {plan.warnings.length > 0 && (
                  <Banner tone="amber">
                    <p className="font-medium">Some rows need a look:</p>
                    <ul className="mt-1 list-disc pl-5">
                      {plan.warnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  </Banner>
                )}
                {plan.lines.map((line) => (
                  <Card key={line.name} className="overflow-hidden">
                    <CardHeader title={line.name} description={`${line.tanks.length} tank${line.tanks.length === 1 ? "" : "s"}`} />
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
                          <tr>
                            <th className="px-5 py-2 font-medium">Row</th>
                            <th className="px-3 py-2 font-medium">Tank</th>
                            <th className="px-3 py-2 font-medium">Born</th>
                            <th className="px-3 py-2 font-medium">Last bred</th>
                            <th className="px-3 py-2 font-medium">Eggs</th>
                            <th className="px-3 py-2 font-medium">Fry</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {line.tanks.map((t) => (
                            <tr key={t.row}>
                              <td className="px-5 py-2 text-slate-400">{t.row}</td>
                              <td className="px-3 py-2 font-medium">{t.label || <span className="text-slate-400">no label</span>}</td>
                              <td className="px-3 py-2">{formatDate(t.birthDate)}</td>
                              <td className="px-3 py-2">{formatDate(t.lastBredOn)}</td>
                              <td className="px-3 py-2">{t.lastBredOn ? <OutcomeBadge outcome={t.outcome} /> : "—"}</td>
                              <td className="px-3 py-2">{formatDate(t.fryDate)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                ))}
              </>
            )}
          </>
        );
      }}
    </ActionForm>
  );
}
