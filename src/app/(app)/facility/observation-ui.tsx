"use client";

import { useState } from "react";
import { CheckCircle2, Droplets, Fish, Recycle, Sparkles, Trash2, TriangleAlert, Waves, Wrench } from "lucide-react";
import { createObservationAction, deleteObservationAction, resolveObservationAction } from "@/app/actions/community";
import { ActionButton, ActionForm, Field, SubmitButton, Textarea, inputClass, useFormState } from "@/components/form";
import { Time } from "@/components/time";
import { Avatar, Badge, Card, cx } from "@/components/ui";
import { CATEGORIES, SEVERITIES, type Category, type Severity } from "@/lib/observation-types";
import type { Observation } from "@/lib/services/observations";

const ICONS: Record<Category, typeof Fish> = {
  tank_cleanliness: Sparkles,
  hose_cleanliness: Waves,
  equipment: Wrench,
  area_dirty: Recycle,
  water_quality: Droplets,
  fish_health: Fish,
  other: TriangleAlert,
};

function CategoryPicker() {
  const state = useFormState();
  const [value, setValue] = useState<Category | "">("");
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-slate-700">What is it about?</legend>
      <input type="hidden" name="category" value={value} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(Object.keys(CATEGORIES) as Category[]).map((c) => {
          const Icon = ICONS[c];
          return (
            <button
              key={c}
              type="button"
              aria-pressed={value === c}
              onClick={() => setValue(c)}
              className={cx(
                "flex flex-col items-center gap-1 rounded-xl border px-2 py-3 text-center text-xs font-medium transition-colors",
                value === c ? "border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-500/20" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
              )}
            >
              <Icon className={cx("h-5 w-5", value === c ? "text-brand-600" : "text-slate-400")} />
              {CATEGORIES[c]}
            </button>
          );
        })}
      </div>
      {state.fieldErrors?.category && <p className="mt-1 text-sm text-rose-600">{state.fieldErrors.category}</p>}
    </fieldset>
  );
}

export function ObservationForm() {
  const [formKey, setFormKey] = useState(0);
  return (
    <ActionForm key={formKey} action={createObservationAction} onSuccess={() => setTimeout(() => setFormKey((k) => k + 1), 2500)} className="space-y-4">
      <CategoryPicker />
      <Field label="How important?" name="severity">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(SEVERITIES) as Severity[]).map((s) => (
            <label key={s} className="cursor-pointer">
              <input type="radio" name="severity" value={s} defaultChecked={s === "normal"} className="peer sr-only" />
              <span
                className={cx(
                  "inline-block rounded-full border px-3 py-1.5 text-sm font-medium transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500",
                  "border-slate-200 text-slate-600",
                  s === "info" && "peer-checked:border-slate-500 peer-checked:bg-slate-100 peer-checked:text-slate-900",
                  s === "normal" && "peer-checked:border-amber-400 peer-checked:bg-amber-50 peer-checked:text-amber-800",
                  s === "urgent" && "peer-checked:border-rose-400 peer-checked:bg-rose-50 peer-checked:text-rose-700",
                )}
              >
                {SEVERITIES[s]}
              </span>
            </label>
          ))}
        </div>
      </Field>
      <Field label="Details" name="body" hint="Which rack, tank or piece of equipment? What did you see? Urgent reports notify admins right away.">
        <Textarea name="body" maxLength={2000} placeholder="e.g. Rack B hoses have algae build-up; tank B4 water flow is very slow." />
      </Field>
      <SubmitButton pendingText="Saving…">Submit observation</SubmitButton>
    </ActionForm>
  );
}

type ObservationView = Omit<Observation, "createdAt" | "resolvedAt"> & { createdAt: string; resolvedAt: string | null };

export function ObservationCard({ o, canDelete }: { o: ObservationView; canDelete: boolean }) {
  const [resolving, setResolving] = useState(false);
  const Icon = ICONS[o.category];
  const resolved = o.status === "resolved";
  return (
    <Card className={cx("p-4 sm:p-5", resolved && "bg-slate-50/60", o.severity === "urgent" && !resolved && "border-rose-200")}>
      <div className="flex items-start gap-3">
        <span className={cx("rounded-lg p-2", resolved ? "bg-emerald-50 text-emerald-600" : o.severity === "urgent" ? "bg-rose-50 text-rose-600" : "bg-slate-100 text-slate-500")}>
          {resolved ? <CheckCircle2 className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-900">{CATEGORIES[o.category]}</span>
            {o.severity === "urgent" && <Badge tone="red">Urgent</Badge>}
            {o.severity === "info" && <Badge>FYI</Badge>}
            {resolved && <Badge tone="green">Resolved</Badge>}
          </div>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">{o.body}</p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
            <Avatar name={o.userName ?? "?"} size="sm" />
            {o.userName ?? "Former member"} · <Time iso={o.createdAt} />
          </p>
          {resolved && (
            <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              Resolved by {o.resolvedByName ?? "someone"}
              {o.resolvedAt && (
                <>
                  {" "}
                  · <Time iso={o.resolvedAt} />
                </>
              )}
              {o.resolutionNote && <span className="mt-0.5 block text-sm text-emerald-900">{o.resolutionNote}</span>}
            </p>
          )}
          {resolving && !resolved && (
            <ActionForm action={resolveObservationAction} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input type="hidden" name="id" value={o.id} />
              <input name="note" maxLength={500} placeholder="What was done? (optional)" aria-label="Resolution note" className={cx(inputClass, "flex-1")} autoFocus />
              <SubmitButton size="sm" pendingText="Saving…">
                Mark resolved
              </SubmitButton>
            </ActionForm>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {!resolved && !resolving && (
              <button type="button" onClick={() => setResolving(true)} className="text-sm font-medium text-brand-700 hover:underline">
                Resolve…
              </button>
            )}
            {resolved && (
              <ActionButton action={resolveObservationAction} fields={{ id: o.id, reopen: 1 }} variant="ghost">
                Reopen
              </ActionButton>
            )}
            {canDelete && (
              <ActionButton action={deleteObservationAction} fields={{ id: o.id }} variant="ghost" confirm="Delete this observation?">
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </ActionButton>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
