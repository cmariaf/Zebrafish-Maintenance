"use client";

import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { registerAction } from "@/app/actions/auth";
import { ActionForm, Field, Input, SubmitButton } from "@/components/form";
import { Banner, Card, LinkButton } from "@/components/ui";

export function RegisterForm({ domains, firstUser }: { domains: string[]; firstUser: boolean }) {
  const domainHint = domains.length ? `Must end in ${domains.map((d) => "@" + d).join(" or ")}` : undefined;
  return (
    <Card className="p-6 sm:p-8">
      <ActionForm action={registerAction} className="space-y-4" showMessages>
        {(state) =>
          state.message === "pending" ? (
            <div className="py-4 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
              <h2 className="mt-3 text-lg font-semibold">Account created</h2>
              <p className="mt-1 text-sm text-slate-500">
                A lab admin needs to approve your account. You can sign in as soon as they do.
              </p>
              <LinkButton href="/login" variant="secondary" className="mt-6">
                Back to sign in
              </LinkButton>
            </div>
          ) : (
            <>
              <h2 className="text-lg font-semibold">Create your account</h2>
              {firstUser && (
                <Banner tone="amber">
                  You are the first person here, so your account will be the <strong>admin</strong> account.
                </Banner>
              )}
              <Field label="Full name" name="displayName" hint="Shown to your lab mates, e.g. Alex Rivera">
                <Input name="displayName" autoComplete="name" required />
              </Field>
              <Field label="Institutional email" name="email" hint={domainHint}>
                <Input name="email" type="email" autoComplete="email" autoCapitalize="none" required />
              </Field>
              <Field label="Username" name="username" hint="Lowercase letters, numbers, dots or dashes">
                <Input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" required />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Password" name="password" hint="At least 8 characters">
                  <Input name="password" type="password" autoComplete="new-password" required />
                </Field>
                <Field label="Confirm password" name="confirm">
                  <Input name="confirm" type="password" autoComplete="new-password" required />
                </Field>
              </div>
              <SubmitButton className="w-full" pendingText="Creating account…">
                Create account
              </SubmitButton>
              <p className="text-center text-sm text-slate-500">
                Already have an account?{" "}
                <Link href="/login" className="font-medium text-brand-700 hover:underline">
                  Sign in
                </Link>
              </p>
            </>
          )
        }
      </ActionForm>
    </Card>
  );
}
