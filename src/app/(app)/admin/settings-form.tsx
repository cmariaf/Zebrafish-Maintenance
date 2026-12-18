"use client";

import { settingsAction } from "@/app/actions/admin";
import { ActionForm, Field, Input, Select, SubmitButton } from "@/components/form";
import type { Settings } from "@/lib/services/settings";

export function SettingsForm({ settings, timeZones }: { settings: Settings; timeZones: string[] }) {
  const zones = timeZones.includes(settings.timezone) ? timeZones : [settings.timezone, ...timeZones];
  return (
    <ActionForm action={settingsAction} className="space-y-4">
      <Field label="Lab or facility name" name="labName">
        <Input name="labName" defaultValue={settings.labName} maxLength={80} required />
      </Field>
      <Field label="Time zone" name="timezone" hint="Decides when “today” starts for due dates">
        <Select name="timezone" defaultValue={settings.timezone}>
          {zones.map((z) => (
            <option key={z} value={z}>
              {z.replace(/_/g, " ")}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Breed every (months)" name="breedIntervalMonths">
          <Input name="breedIntervalMonths" type="number" min={1} max={24} defaultValue={settings.breedIntervalMonths} />
        </Field>
        <Field label="Sac at age (months)" name="sacAgeMonths">
          <Input name="sacAgeMonths" type="number" min={1} max={120} defaultValue={settings.sacAgeMonths} />
        </Field>
        <Field label="Move fry at (months)" name="fryMoveMonths">
          <Input name="fryMoveMonths" type="number" min={1} max={24} defaultValue={settings.fryMoveMonths} />
        </Field>
        <Field label="“Due soon” window (days)" name="dueSoonDays">
          <Input name="dueSoonDays" type="number" min={0} max={60} defaultValue={settings.dueSoonDays} />
        </Field>
      </div>
      <SubmitButton pendingText="Saving…">Save settings</SubmitButton>
    </ActionForm>
  );
}
