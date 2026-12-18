"use client";

import { profileAction } from "@/app/actions/account";
import { ActionForm, Field, Input, SubmitButton } from "@/components/form";

export function ProfileForm({
  displayName,
  notifyReminders,
  notifyDms,
  notifyChat,
}: {
  displayName: string;
  notifyReminders: boolean;
  notifyDms: boolean;
  notifyChat: boolean;
}) {
  const toggles = [
    { name: "notifyReminders", label: "Daily reminder when tanks are overdue or due", checked: notifyReminders },
    { name: "notifyDms", label: "Direct messages", checked: notifyDms },
    { name: "notifyChat", label: "Every new post in Lab chat", checked: notifyChat },
  ];
  return (
    <ActionForm action={profileAction} className="space-y-4">
      <Field label="Your name" name="displayName">
        <Input name="displayName" defaultValue={displayName} maxLength={60} required />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">Send me push notifications for</legend>
        <div className="space-y-2">
          {toggles.map((t) => (
            <label key={t.name} className="flex cursor-pointer items-center gap-3 text-sm text-slate-700">
              <input type="checkbox" name={t.name} defaultChecked={t.checked} className="h-4 w-4 rounded border-slate-300 text-brand-600" />
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>
      <SubmitButton pendingText="Saving…">Save</SubmitButton>
    </ActionForm>
  );
}
