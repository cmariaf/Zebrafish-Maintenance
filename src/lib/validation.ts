import { z } from "zod";
import { isISODate } from "./dates";
import { PASSWORD_MAX, PASSWORD_MIN } from "./auth/password";

/** Trims and collapses form text; treats a missing field as "". */
const text = (max: number) =>
  z.preprocess((v) => (typeof v === "string" ? v.trim() : v ?? ""), z.string().max(max, `Keep it under ${max} characters.`));

export const requiredText = (max: number, message = "This field is required.") => text(max).pipe(z.string().min(1, message));
export const optionalText = text;

export const isoDate = z
  .string({ message: "Enter a date." })
  .refine((v) => isISODate(v), "Enter a valid date.");

export const id = z.coerce.number().int().positive();

export const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());

export const username = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Use at least 3 characters.")
  .max(32, "Use at most 32 characters.")
  .regex(/^[a-z0-9._-]+$/, "Use only letters, numbers, dots, dashes and underscores.");

export const password = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`)
  .max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters.`);

export const email = z.string().trim().toLowerCase().max(254).email("Enter a valid email address.");

export const registerSchema = z
  .object({
    username,
    displayName: requiredText(60, "Enter your name."),
    email,
    password,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don't match." });

export const loginSchema = z.object({
  login: requiredText(254, "Enter your username or email."),
  password: z.string().min(1, "Enter your password.").max(PASSWORD_MAX),
});

export const changePasswordSchema = z
  .object({ current: z.string().min(1, "Enter your current password."), password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords don't match." });

export const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour.");

export const lineSchema = z.object({
  name: requiredText(60, "Enter a line name."),
  description: optionalText(300),
  color,
});

export const tankSchema = z.object({
  lineId: z.coerce.number({ message: "Choose a fish line." }).int().positive("Choose a fish line."),
  label: optionalText(40),
  stage: z.enum(["adult", "fry"]),
  birthDate: isoDate,
  parentTankId: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.coerce.number().int().positive().nullable()),
  notes: optionalText(1000),
});

export const outcome = z.enum(["yes", "few", "no"]);

export const settingsSchema = z.object({
  labName: requiredText(80, "Enter a name."),
  timezone: requiredText(64),
  breedIntervalMonths: z.coerce.number().int().min(1).max(24),
  sacAgeMonths: z.coerce.number().int().min(1).max(120),
  fryMoveMonths: z.coerce.number().int().min(1).max(24),
  dueSoonDays: z.coerce.number().int().min(0).max(60),
});

export const observationSchema = z.object({
  category: z.enum(["tank_cleanliness", "hose_cleanliness", "equipment", "area_dirty", "water_quality", "fish_health", "other"], {
    message: "Choose what this is about.",
  }),
  severity: z.enum(["info", "normal", "urgent"]),
  body: requiredText(2000, "Describe what you saw."),
});

export const messageBody = requiredText(2000, "Write a message first.");

export function formObject(form: FormData): Record<string, FormDataEntryValue> {
  const out: Record<string, FormDataEntryValue> = {};
  for (const [k, v] of form.entries()) if (!(k in out)) out[k] = v;
  return out;
}
