import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import type { Health, Outcome } from "@/lib/schedule";

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

type Variant = "primary" | "secondary" | "danger" | "ghost";
type Size = "sm" | "md";

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap",
    size === "sm" ? "px-3 py-1.5 text-sm" : "px-4 py-2.5 text-sm",
    variant === "primary" && "bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:bg-brand-800",
    variant === "secondary" && "border border-slate-300 bg-white text-slate-700 shadow-sm hover:bg-slate-50 active:bg-slate-100",
    variant === "danger" && "bg-rose-600 text-white shadow-sm hover:bg-rose-700",
    variant === "ghost" && "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
    extra,
  );
}

export function LinkButton({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

export function Card({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div className={cx("rounded-2xl border border-slate-200 bg-white shadow-sm", className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
      <div className="min-w-0">
        <h2 className="font-semibold text-slate-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-slate-500">{description}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

const BADGE_TONES = {
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  brand: "bg-brand-50 text-brand-800 ring-brand-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
} as const;
export type Tone = keyof typeof BADGE_TONES;

export function Badge({ tone = "slate", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        BADGE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function HealthBadge({ health }: { health: Health }) {
  if (health === "overdue") return <Badge tone="red">Overdue</Badge>;
  if (health === "due_soon") return <Badge tone="amber">Due soon</Badge>;
  if (health === "inactive") return <Badge>Inactive</Badge>;
  return <Badge tone="green">On track</Badge>;
}

const OUTCOME_STYLE: Record<Outcome, { cls: string; label: string }> = {
  yes: { cls: "bg-emerald-500", label: "Yes" },
  few: { cls: "bg-amber-400", label: "Few" },
  no: { cls: "bg-rose-500", label: "No" },
};

export function OutcomeBadge({ outcome }: { outcome: Outcome | null }) {
  if (!outcome) return <Badge>Not recorded</Badge>;
  const tone: Tone = outcome === "yes" ? "green" : outcome === "few" ? "amber" : "red";
  return <Badge tone={tone}>{OUTCOME_STYLE[outcome].label}</Badge>;
}

/** Small coloured dots for the last few egg results, newest on the left. */
export function OutcomeDots({ outcomes }: { outcomes: (Outcome | null)[] }) {
  if (outcomes.length === 0) return <span className="text-xs text-slate-400">No breeding yet</span>;
  const label = outcomes.map((o) => (o ? OUTCOME_STYLE[o].label : "not recorded")).join(", ");
  return (
    <span className="inline-flex items-center gap-1" title={`Latest first: ${label}`} aria-label={`Recent egg results, latest first: ${label}`}>
      {outcomes.map((o, i) => (
        <span
          key={i}
          className={cx("h-2.5 w-2.5 rounded-full", o ? OUTCOME_STYLE[o].cls : "bg-slate-300", i > 0 && "opacity-70")}
        />
      ))}
    </span>
  );
}

export function LineDot({ color, className }: { color: string; className?: string }) {
  return <span className={cx("inline-block h-2.5 w-2.5 shrink-0 rounded-full", className)} style={{ backgroundColor: color }} />;
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {icon && <div className="mb-3 rounded-full bg-brand-50 p-3 text-brand-600">{icon}</div>}
      <p className="font-medium text-slate-900">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-slate-500">{children}</div>}
    </div>
  );
}

export function Banner({ tone = "brand", children }: { tone?: "brand" | "green" | "amber" | "red"; children: ReactNode }) {
  const cls = {
    brand: "border-brand-200 bg-brand-50 text-brand-900",
    green: "border-emerald-200 bg-emerald-50 text-emerald-900",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    red: "border-rose-200 bg-rose-50 text-rose-900",
  }[tone];
  return <div className={cx("mb-6 rounded-xl border px-4 py-3 text-sm", cls)}>{children}</div>;
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const hues = ["bg-sky-500", "bg-violet-500", "bg-emerald-500", "bg-rose-500", "bg-amber-500", "bg-indigo-500", "bg-teal-500", "bg-fuchsia-500"];
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white",
        hues[hash % hues.length],
        size === "sm" ? "h-7 w-7 text-xs" : "h-9 w-9 text-sm",
      )}
    >
      {initials || "?"}
    </span>
  );
}

export function FishLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#0891b2" />
      <path
        d="M14 32c6-9 15-13 24-11 4 1 7 3 9 5l7-6v24l-7-6c-2 2-5 4-9 5-9 2-18-2-24-11z"
        fill="#ecfeff"
      />
      <path d="M23 28.5h20M21 32h24M23 35.5h20" stroke="#0891b2" strokeWidth="1.8" strokeLinecap="round" opacity=".6" />
      <circle cx="20" cy="30" r="2.2" fill="#0e7490" />
    </svg>
  );
}
