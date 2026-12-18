"use client";

import { createLineAction, updateLineAction } from "@/app/actions/tanks";
import { ActionForm, Field, Input, SubmitButton } from "@/components/form";
import type { FishLine } from "@/lib/services/tanks";

export function NewLineForm() {
  return (
    <ActionForm action={createLineAction} resetOnSuccess className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <Field label="Name" name="name">
        <Input name="name" placeholder="e.g. MPO-MPEG" maxLength={60} required />
      </Field>
      <Field label="Description (optional)" name="description">
        <Input name="description" placeholder="Genotype, origin…" maxLength={300} />
      </Field>
      <div className="flex items-end gap-2">
        <Field label="Colour" name="color">
          <Input name="color" type="color" defaultValue="#0891b2" className="h-[42px] w-14 cursor-pointer p-1" />
        </Field>
        <SubmitButton pendingText="Adding…">Add</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function LineEditor({ line }: { line: FishLine }) {
  return (
    <ActionForm action={updateLineAction} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <input type="hidden" name="id" value={line.id} />
      <Field label="Name" name="name">
        <Input name="name" defaultValue={line.name} maxLength={60} required />
      </Field>
      <Field label="Description" name="description">
        <Input name="description" defaultValue={line.description} maxLength={300} />
      </Field>
      <div className="flex items-end gap-2">
        <Field label="Colour" name="color">
          <Input name="color" type="color" defaultValue={line.color} className="h-[42px] w-14 cursor-pointer p-1" />
        </Field>
        <SubmitButton variant="secondary" pendingText="Saving…">
          Save
        </SubmitButton>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-600 sm:col-span-3">
        <input type="checkbox" name="archived" defaultChecked={line.archived} className="h-4 w-4 rounded border-slate-300" />
        Archived
        <span className="text-slate-400">· {line.activeTanks} active tank{line.activeTanks === 1 ? "" : "s"}</span>
      </label>
    </ActionForm>
  );
}
