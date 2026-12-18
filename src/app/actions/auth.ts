"use server";

import { redirect } from "next/navigation";
import { runAction, type ActionState } from "@/lib/action";
import { userOrThrow } from "@/lib/auth/guards";
import { clearFailures, clientIp, isRateLimited, recordFailure } from "@/lib/auth/rate-limit";
import { createSession, destroyAllSessionsFor, destroySession } from "@/lib/auth/session";
import { allowedEmailDomains, isAllowedEmail } from "@/lib/config";
import { UserError } from "@/lib/errors";
import { authenticate, changePassword, registerUser } from "@/lib/services/users";
import { changePasswordSchema, formObject, loginSchema, registerSchema } from "@/lib/validation";

export async function registerAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const ip = await clientIp();
    if (await isRateLimited(`register:${ip}`, 10)) throw new UserError("Too many sign-ups from this network. Try again in 15 minutes.");
    const input = registerSchema.parse(formObject(form));
    if (!isAllowedEmail(input.email)) {
      const domains = allowedEmailDomains();
      throw new UserError(
        domains.length ? `Use your institutional email (${domains.map((d) => "@" + d).join(", ")}).` : "Registration is not configured yet.",
        "email",
      );
    }
    await recordFailure(`register:${ip}`); // counts every sign-up attempt from this network
    const user = await registerUser(input);
    if (user.status === "active") {
      await createSession(user.id);
      redirect("/");
    }
    return { message: "pending" };
  });
}

export async function loginAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const result = await runAction(async () => {
    const { login, password } = loginSchema.parse(formObject(form));
    const ip = await clientIp();
    const userKey = `login:${login.toLowerCase()}`;
    const ipKey = `login-ip:${ip}`;
    if ((await isRateLimited(userKey, 8)) || (await isRateLimited(ipKey, 30)))
      throw new UserError("Too many failed attempts. Wait 15 minutes and try again.");
    const res = await authenticate(login, password);
    if (!res.ok) {
      if (res.reason === "invalid") {
        await recordFailure(userKey, ipKey);
        throw new UserError("Wrong username or password.");
      }
      if (res.reason === "pending") throw new UserError("Your account is waiting for an admin to approve it.");
      throw new UserError("This account has been disabled. Contact your lab admin.");
    }
    await clearFailures(userKey);
    await createSession(res.user.id);
    // (A temporary password is handled by the app layout, which asks for a new one first.)
  });
  if (result.ok) {
    const next = String(form.get("next") ?? "");
    // Only follow same-site relative paths, never "//evil.com".
    const safe = next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
    redirect(safe);
  }
  return result;
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}

export async function changePasswordAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await userOrThrow();
    const input = changePasswordSchema.parse(formObject(form));
    await changePassword(user.id, input.current, input.password);
    // Sign out other devices, keep this one.
    await destroyAllSessionsFor(user.id);
    await createSession(user.id);
    return { message: "Password changed. Other devices were signed out." };
  });
}
