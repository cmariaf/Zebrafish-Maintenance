"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { MessageSquarePlus, Search } from "lucide-react";
import { logBreedingAction } from "@/app/actions/tanks";
import { ActionForm, Field, Input, SubmitButton, inputClass } from "@/components/form";
import { displayLabel } from "@/components/tank-table";
import { Badge, Card, LineDot, OutcomeDots, cx } from "@/components/ui";
import { formatDate, relativeDays } from "@/lib/dates";
import type { Outcome } from "@/lib/schedule";

export interface BreedTank {
  id: number;
  lineId: number;
  lineName: string;
  lineColor: string;
  label: string;
  birthDate: string;
  lastBredOn: string | null;
  recentOutcomes: (Outcome | null)[];
  nextBreedDate: string | null;
  breedAlert: "overdue" | "due_soon" | null;
}

const OPTIONS: { value: Outcome; label: string; on: string }[] = [
  { value: "yes", label: "Yes", on: "bg-emerald-600 text-white border-emerald-600" },
  { value: "few", label: "Few", on: "bg-amber-500 text-white border-amber-500" },
  { value: "no", label: "No", on: "bg-rose-600 text-white border-rose-600" },
];

export function BreedForm({ tanks, today, focusTankId }: { tanks: BreedTank[]; today: string; focusTankId: number | null }) {
  const [outcomes, setOutcomes] = useState<Record<number, Outcome>>({});
  const [notesOpen, setNotesOpen] = useState<Record<number, boolean>>({});
  const [onlyDue, setOnlyDue] = useState(false);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(focusTankId === null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tanks.filter((t) => {
      if (!showAll && t.id !== focusTankId) return false;
      if (outcomes[t.id]) return true; // never hide a tank you already picked
      if (onlyDue && !t.breedAlert) return false;
      if (q && !`${t.lineName} ${t.label} tank ${t.label}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tanks, query, onlyDue, outcomes, showAll, focusTankId]);

  const groups = useMemo(() => {
    const map = new Map<number, { name: string; color: string; tanks: BreedTank[] }>();
    for (const t of visible) {
      if (!map.has(t.lineId)) map.set(t.lineId, { name: t.lineName, color: t.lineColor, tanks: [] });
      map.get(t.lineId)!.tanks.push(t);
    }
    return [...map.values()];
  }, [visible]);

  const selected = Object.keys(outcomes).length;
  const dueCount = tanks.filter((t) => t.breedAlert).length;

  const toggle = (id: number, value: Outcome) =>
    setOutcomes((prev) => {
      const next = { ...prev };
      if (next[id] === value) delete next[id];
      else next[id] = value;
      return next;
    });

  return (
    <ActionForm action={logBreedingAction}>
      {focusTankId !== null && <input type="hidden" name="returnTo" value={`/tanks/${focusTankId}`} />}
      <Card className="mb-4 p-4">
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr] sm:items-end">
          <Field label="Breeding date" name="bredOn">
            <Input name="bredOn" type="date" defaultValue={today} max={today} required />
          </Field>
          {showAll && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative min-w-48 flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Find a line or tank"
                  aria-label="Find a line or tank"
                  className={cx(inputClass, "pl-9")}
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={onlyDue}
                  onChange={(e) => setOnlyDue(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600"
                />
                Only due tanks ({dueCount})
              </label>
            </div>
          )}
        </div>
      </Card>

      {!showAll && (
        <button type="button" onClick={() => setShowAll(true)} className="mb-3 text-sm font-medium text-brand-700 hover:underline">
          Show all tanks
        </button>
      )}

      {groups.length === 0 && <p className="py-10 text-center text-sm text-slate-500">No tanks match.</p>}

      <div className="space-y-4">
        {groups.map((g) => (
          <Card key={g.name} className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-2.5">
              <LineDot color={g.color} />
              <h2 className="text-sm font-semibold">{g.name}</h2>
            </div>
            <ul className="divide-y divide-slate-100">
              {g.tanks.map((t) => {
                const picked = outcomes[t.id];
                return (
                  <li key={t.id} className={cx("px-4 py-3 transition-colors", picked && "bg-brand-50/40")}>
                    <input type="hidden" name="tankId" value={t.id} />
                    {picked && <input type="hidden" name={`outcome-${t.id}`} value={picked} />}
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {displayLabel(t) && <span className="font-medium">{displayLabel(t)}</span>}
                          {t.breedAlert === "overdue" && <Badge tone="red">Overdue</Badge>}
                          {t.breedAlert === "due_soon" && <Badge tone="amber">Due</Badge>}
                        </div>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                          <span>Born {formatDate(t.birthDate)}</span>
                          <span aria-hidden>·</span>
                          <span>{t.lastBredOn ? `Last bred ${relativeDays(t.lastBredOn, today)}` : "Never bred"}</span>
                          <OutcomeDots outcomes={t.recentOutcomes.slice(0, 3)} />
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5" role="group" aria-label={`Eggs from ${displayLabel(t) || `tank born ${formatDate(t.birthDate)}`}`}>
                        <span className="mr-1 hidden text-xs text-slate-500 sm:inline">Eggs?</span>
                        {OPTIONS.map((o) => (
                          <button
                            key={o.value}
                            type="button"
                            aria-pressed={picked === o.value}
                            onClick={() => toggle(t.id, o.value)}
                            className={cx(
                              "min-w-14 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors",
                              picked === o.value ? o.on : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
                            )}
                          >
                            {o.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setNotesOpen((p) => ({ ...p, [t.id]: !p[t.id] }))}
                          className={cx("rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700", notesOpen[t.id] && "text-brand-600")}
                          aria-label="Add a note"
                          aria-expanded={!!notesOpen[t.id]}
                        >
                          <MessageSquarePlus className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                    {notesOpen[t.id] && (
                      <textarea
                        name={`notes-${t.id}`}
                        maxLength={1000}
                        rows={2}
                        placeholder="Notes (optional), e.g. 'only 2 pairs set up', 'eggs unfertilised'"
                        aria-label={`Notes for ${displayLabel(t) || `tank born ${formatDate(t.birthDate)}`}`}
                        className={cx(inputClass, "mt-2 min-h-0")}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>

      <div className="sticky bottom-20 z-10 mt-6 lg:bottom-4">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
          <p className="pl-1 text-sm text-slate-600">
            {selected === 0 ? "Tap Yes, Few or No on the tanks you bred." : `${selected} tank${selected === 1 ? "" : "s"} ready to save`}
          </p>
          <div className="flex gap-2">
            <Link href={focusTankId ? `/tanks/${focusTankId}` : "/"} className="hidden rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 sm:block">
              Cancel
            </Link>
            <SubmitButton disabled={selected === 0} pendingText="Saving…">
              Save {selected > 0 ? selected : ""}
            </SubmitButton>
          </div>
        </div>
      </div>
    </ActionForm>
  );
}
