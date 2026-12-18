/**
 * Date helpers for calendar dates ("YYYY-MM-DD" strings) with no time of day.
 * All arithmetic is done in UTC so that no time zone or daylight-saving change
 * can move a date by one day.
 */

export type ISODate = string;

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isISODate(value: unknown): value is ISODate {
  if (typeof value !== "string") return false;
  const m = ISO_RE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

function toUTC(date: ISODate): Date {
  const m = ISO_RE.exec(date);
  if (!m) throw new Error(`Invalid date: ${date}`);
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
}

export function fromUTCDate(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

/**
 * Adds whole months like Excel's EDATE: the day of the month is kept, and is
 * clamped to the last day when the target month is shorter (Jan 31 + 1 → Feb 28).
 */
export function addMonths(date: ISODate, months: number): ISODate {
  const d = toUTC(date);
  const day = d.getUTCDate();
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return fromUTCDate(target);
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = toUTC(date);
  d.setUTCDate(d.getUTCDate() + days);
  return fromUTCDate(d);
}

/** Whole days from `a` to `b` (positive when b is later). */
export function daysBetween(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b).getTime() - toUTC(a).getTime()) / 86_400_000);
}

/** Today's calendar date in the given IANA time zone. */
export function todayIn(timeZone: string, now: Date = new Date()): ISODate {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    return `${get("year")}-${get("month")}-${get("day")}`;
  } catch {
    return fromUTCDate(now);
  }
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** "Jan 6, 2026" */
export function formatDate(date: ISODate | null | undefined): string {
  if (!date) return "—";
  return toUTC(date).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** "today", "tomorrow", "in 5 days", "3 days ago", "in 2 months"… */
export function relativeDays(date: ISODate, today: ISODate): string {
  const n = daysBetween(today, date);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  const abs = Math.abs(n);
  let text: string;
  if (abs < 45) text = `${abs} days`;
  else if (abs < 365) text = `${Math.round(abs / 30.44)} months`;
  else {
    const years = abs / 365.25;
    text = `${years.toFixed(years < 10 ? 1 : 0).replace(/\.0$/, "")} years`;
  }
  return n > 0 ? `in ${text}` : `${text} ago`;
}

/** Age as "4 mo", "1 yr 2 mo", "12 days". */
export function formatAge(birth: ISODate, today: ISODate): string {
  const days = daysBetween(birth, today);
  if (days < 0) return "not born yet";
  if (days < 31) return `${days} day${days === 1 ? "" : "s"}`;
  let months = 0;
  while (addMonths(birth, months + 1) <= today) months++;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${months} mo`;
  return rest ? `${years} yr ${rest} mo` : `${years} yr`;
}
