"use client";

import { useState } from "react";
import { createTankAction, updateTankAction } from "@/app/actions/tanks";
import { ActionForm, Field, Input, Select, SubmitButton, Textarea } from "./form";

export interface TankFormValues {
  id?: number;
  lineId?: number;
  label: string;
  stage: "adult" | "fry";
  birthDate: string;
  parentTankId: number | null;
  notes: string;
}

export function TankForm({
  values,
  lines,
  parents,
  today,
}: {
  values: TankFormValues;
  lines: { id: number; name: string }[];
  parents: { id: number; name: string }[];
  today: string;
}) {
  const [stage, setStage] = useState(values.stage);
  const editing = values.id !== undefined;
  return (
    <ActionForm action={editing ? updateTankAction : createTankAction} className="space-y-4">
      {editing && <input type="hidden" name="id" value={values.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Fish line" name="lineId">
          <Select name="lineId" defaultValue={values.lineId ?? ""} required>
            <option value="" disabled>
              Choose a line…
            </option>
            {lines.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Tank note" name="label" hint="What’s written on the tank, e.g. 3 or “big”. Leave empty if there’s nothing.">
          <Input name="label" defaultValue={values.label} maxLength={40} />
        </Field>
        <Field label="Stage" name="stage">
          <Select name="stage" value={stage} onChange={(e) => setStage(e.target.value as "adult" | "fry")}>
            <option value="adult">Adult (breeding side)</option>
            <option value="fry">Fry (nursery)</option>
          </Select>
        </Field>
        <Field
          label={stage === "fry" ? "Date the fry were born" : "Date of birth"}
          name="birthDate"
          hint="Sac and move dates are calculated from this"
        >
          <Input name="birthDate" type="date" defaultValue={values.birthDate} max={today} required />
        </Field>
        <Field label="Parent tank (optional)" name="parentTankId" className="sm:col-span-2" hint="Which tank these fish came from">
          <Select name="parentTankId" defaultValue={values.parentTankId ?? ""}>
            <option value="">None</option>
            {parents
              .filter((p) => p.id !== values.id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Notes" name="notes" className="sm:col-span-2">
          <Textarea name="notes" defaultValue={values.notes} maxLength={1000} placeholder="Genotype, number of fish, special care…" />
        </Field>
      </div>
      <SubmitButton pendingText="Saving…">{editing ? "Save changes" : "Create tank"}</SubmitButton>
    </ActionForm>
  );
}
