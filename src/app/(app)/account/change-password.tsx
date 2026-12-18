"use client";

import { useRouter } from "next/navigation";
import { changePasswordAction } from "@/app/actions/auth";
import { ActionForm, Field, Input, SubmitButton } from "@/components/form";
import { Card } from "@/components/ui";

export function ChangePasswordCard({ currentLabel = "Current password", forced = false }: { currentLabel?: string; forced?: boolean }) {
  const router = useRouter();
  return (
    <Card className="p-5">
      <ActionForm action={changePasswordAction} resetOnSuccess onSuccess={
          forced
            ? () => {
                router.replace("/");
                router.refresh();
              }
            : undefined
        } className="space-y-4">
        <Field label={currentLabel} name="current">
          <Input name="current" type="password" autoComplete="current-password" required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="New password" name="password" hint="At least 8 characters">
            <Input name="password" type="password" autoComplete="new-password" required />
          </Field>
          <Field label="Confirm new password" name="confirm">
            <Input name="confirm" type="password" autoComplete="new-password" required />
          </Field>
        </div>
        <SubmitButton pendingText="Saving…">Change password</SubmitButton>
      </ActionForm>
    </Card>
  );
}
