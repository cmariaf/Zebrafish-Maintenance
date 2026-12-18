import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { AuthError } from "./auth/guards";
import { UserError } from "./errors";

export type ActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Extra data for the form (e.g. a generated temporary password). */
  data?: Record<string, unknown>;
  /** Changes on every submit so the UI can react to repeated results. */
  at?: number;
};

/**
 * Runs a Server Action body and turns expected errors into a form state:
 * validation errors per field, UserError/AuthError messages, and a generic
 * message for anything unexpected (which is logged, never shown).
 */
export async function runAction(fn: () => Promise<ActionState | void>): Promise<ActionState> {
  try {
    const result = await fn();
    return { ok: true, ...(result ?? {}), at: Date.now() };
  } catch (err) {
    unstable_rethrow(err); // let redirect() and notFound() through
    if (err instanceof ZodError) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of err.issues) {
        const key = issue.path.join(".") || "_";
        fieldErrors[key] ??= issue.message;
      }
      return { ok: false, error: "Please check the highlighted fields.", fieldErrors, at: Date.now() };
    }
    if (err instanceof UserError) {
      return {
        ok: false,
        error: err.message,
        fieldErrors: err.field ? { [err.field]: err.message } : undefined,
        at: Date.now(),
      };
    }
    if (err instanceof AuthError) return { ok: false, error: err.message, at: Date.now() };
    console.error(err);
    return { ok: false, error: "Something went wrong. Please try again.", at: Date.now() };
  }
}
