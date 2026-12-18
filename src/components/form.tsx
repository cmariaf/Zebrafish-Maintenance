"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef, type ComponentProps, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import type { ActionState } from "@/lib/action";
import { buttonClass, cx } from "./ui";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

/**
 * A form wired to a Server Action with useActionState. Children can be a
 * render function to read the result (field errors, messages, data).
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  onSuccess,
  showMessages = true,
  ...rest
}: Omit<ComponentProps<"form">, "action" | "children"> & {
  action: Action;
  children: ReactNode | ((state: ActionState) => ReactNode);
  resetOnSuccess?: boolean;
  onSuccess?: (state: ActionState) => void;
  showMessages?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {} as ActionState);
  const ref = useRef<HTMLFormElement>(null);
  const handled = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!state.at || handled.current === state.at) return;
    handled.current = state.at;
    if (state.ok) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.(state);
    }
  }, [state, resetOnSuccess, onSuccess]);

  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      {...rest}
      noValidate
      onSubmit={(e) => {
        // Submit ourselves so React doesn't clear the fields when there are errors.
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
        const data = new FormData(e.currentTarget, submitter);
        startTransition(() => formAction(data));
      }}
    >
      <FieldErrorsProvider state={state} pending={pending}>{typeof children === "function" ? children(state) : children}</FieldErrorsProvider>
      {showMessages && <FormMessage state={state} />}
    </form>
  );
}

// Lightweight context so <Field> can show its own error without prop drilling.
const StateCtx = createContext<ActionState>({});
const PendingCtx = createContext(false);
function FieldErrorsProvider({ state, pending, children }: { state: ActionState; pending: boolean; children: ReactNode }) {
  return (
    <StateCtx.Provider value={state}>
      <PendingCtx.Provider value={pending}>{children}</PendingCtx.Provider>
    </StateCtx.Provider>
  );
}
export function useFormState() {
  return useContext(StateCtx);
}

// Each <Field> gets a unique id so several forms on one page never clash.
const FieldCtx = createContext<string | null>(null);
function useFieldId(name: string) {
  return useContext(FieldCtx) ?? name;
}

export function FormMessage({ state }: { state: ActionState }) {
  if (!state.at) return null;
  if (state.error)
    return (
      <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
        {state.error}
      </p>
    );
  if (state.message && state.message !== "pending")
    return (
      <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
        {state.message}
      </p>
    );
  return null;
}

export function Field({
  label,
  name,
  hint,
  error,
  children,
  className,
}: {
  label: ReactNode;
  name: string;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  const state = useFormState();
  const err = error ?? state.fieldErrors?.[name];
  const id = `${name}-${useId().replace(/:/g, "")}`;
  return (
    <FieldCtx.Provider value={id}>
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {err ? (
        <p id={`${id}-error`} className="mt-1 text-sm text-rose-600">
          {err}
        </p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
    </FieldCtx.Provider>
  );
}

export const inputClass =
  "block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 sm:text-sm disabled:bg-slate-50";

export function Input({ className, name, ...props }: ComponentProps<"input"> & { name: string }) {
  const state = useFormState();
  const invalid = !!state.fieldErrors?.[name];
  const id = useFieldId(name);
  return (
    <input
      id={id}
      name={name}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid ? `${id}-error` : undefined}
      className={cx(inputClass, invalid && "border-rose-400 focus:border-rose-500 focus:ring-rose-500/30", className)}
      {...props}
    />
  );
}

export function Textarea({ className, name, ...props }: ComponentProps<"textarea"> & { name: string }) {
  const state = useFormState();
  const invalid = !!state.fieldErrors?.[name];
  const id = useFieldId(name);
  return (
    <textarea
      id={id}
      name={name}
      aria-invalid={invalid || undefined}
      className={cx(inputClass, "min-h-24", invalid && "border-rose-400", className)}
      {...props}
    />
  );
}

export function Select({ className, name, children, ...props }: ComponentProps<"select"> & { name: string }) {
  const state = useFormState();
  const invalid = !!state.fieldErrors?.[name];
  const id = useFieldId(name);
  return (
    <select
      id={id}
      name={name}
      aria-invalid={invalid || undefined}
      className={cx(inputClass, "pr-8", invalid && "border-rose-400", className)}
      {...props}
    >
      {children}
    </select>
  );
}

export function SubmitButton({
  children,
  pendingText,
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { pendingText?: string; variant?: "primary" | "secondary" | "danger" | "ghost"; size?: "sm" | "md" }) {
  const status = useFormStatus();
  const pending = useContext(PendingCtx) || status.pending;
  return (
    <button type="submit" disabled={pending || props.disabled} className={buttonClass(variant, size, className)} {...props}>
      {pending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {pending && pendingText ? pendingText : children}
    </button>
  );
}

/** A one-button form for quick actions (with an optional confirmation prompt). */
export function ActionButton({
  action,
  fields,
  children,
  confirm,
  variant = "secondary",
  size = "sm",
  className,
  title,
  onDone,
}: {
  onDone?: () => void;
  action: Action;
  fields: Record<string, string | number>;
  children: ReactNode;
  confirm?: string;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
  className?: string;
  title?: string;
}) {
  const [state, formAction] = useActionState(action, {} as ActionState);
  const handled = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (state.at && state.ok && handled.current !== state.at) {
      handled.current = state.at;
      onDone?.();
    }
  }, [state, onDone]);
  return (
    <form
      action={formAction}
      className="inline"
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <SubmitButton variant={variant} size={size} className={className} title={title}>
        {children}
      </SubmitButton>
      {state.error && (
        <span role="alert" className="ml-2 text-xs text-rose-600">
          {state.error}
        </span>
      )}
    </form>
  );
}
