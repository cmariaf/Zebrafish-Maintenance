"use client";

import Link from "next/link";
import { loginAction } from "@/app/actions/auth";
import { ActionForm, Field, Input, SubmitButton } from "@/components/form";
import { Card } from "@/components/ui";

export function LoginForm({ next }: { next: string }) {
  return (
    <Card className="p-6 sm:p-8">
      <h2 className="text-lg font-semibold">Sign in</h2>
      <ActionForm action={loginAction} className="mt-5 space-y-4">
        <input type="hidden" name="next" value={next} />
        <Field label="Username or email" name="login">
          <Input name="login" autoComplete="username" autoCapitalize="none" autoCorrect="off" required autoFocus />
        </Field>
        <Field label="Password" name="password">
          <Input name="password" type="password" autoComplete="current-password" required />
        </Field>
        <SubmitButton className="w-full" pendingText="Signing in…">
          Sign in
        </SubmitButton>
      </ActionForm>
      <p className="mt-6 text-center text-sm text-slate-500">
        New to the lab?{" "}
        <Link href="/register" className="font-medium text-brand-700 hover:underline">
          Create an account
        </Link>
      </p>
      <p className="mt-2 text-center text-xs text-slate-400">Forgot your password? Ask a lab admin to reset it.</p>
    </Card>
  );
}
