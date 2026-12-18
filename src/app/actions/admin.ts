"use server";

import { revalidatePath } from "next/cache";
import { readSheet } from "read-excel-file/universal";
import { z } from "zod";
import { runAction, type ActionState } from "@/lib/action";
import { adminOrThrow } from "@/lib/auth/guards";
import { isValidTimeZone } from "@/lib/dates";
import { UserError } from "@/lib/errors";
import { applyImport, parseSheet, type Cell } from "@/lib/services/import";
import { updateSettings } from "@/lib/services/settings";
import { rejectPending, resetPassword, setRole, setStatus } from "@/lib/services/users";
import { formObject, id, settingsSchema } from "@/lib/validation";

const memberSchema = z.object({
  id,
  action: z.enum(["approve", "reject", "disable", "enable", "make-admin", "make-member", "reset-password"]),
});

export async function memberAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const admin = await adminOrThrow();
    const { id: target, action } = memberSchema.parse(formObject(form));
    if (target === admin.id && (action === "disable" || action === "make-member"))
      throw new UserError(
        action === "disable" ? "You can't disable your own account." : "Ask another admin to change your role.",
      );
    let data: Record<string, unknown> | undefined;
    switch (action) {
      case "approve":
      case "enable":
        await setStatus(target, "active");
        break;
      case "disable":
        await setStatus(target, "disabled");
        break;
      case "reject":
        await rejectPending(target);
        break;
      case "make-admin":
        await setRole(target, "admin");
        break;
      case "make-member":
        await setRole(target, "member");
        break;
      case "reset-password":
        data = { tempPassword: await resetPassword(target), userId: target };
        break;
    }
    revalidatePath("/", "layout");
    return { data };
  });
}

export async function settingsAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    await adminOrThrow();
    const input = settingsSchema.parse(formObject(form));
    if (!isValidTimeZone(input.timezone)) throw new UserError("Pick a time zone from the list.", "timezone");
    await updateSettings(input);
    revalidatePath("/", "layout");
    return { message: "Settings saved." };
  });
}

const MAX_UPLOAD = 5 * 1024 * 1024;

export async function importAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const admin = await adminOrThrow();
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) throw new UserError("Choose an .xlsx file.", "file");
    if (file.size > MAX_UPLOAD) throw new UserError("That file is larger than 5 MB.", "file");
    if (!file.name.toLowerCase().endsWith(".xlsx")) throw new UserError("Only .xlsx files are supported.", "file");
    let rows: Cell[][];
    try {
      rows = (await readSheet(file)) as Cell[][];
    } catch {
      throw new UserError("That file could not be read as an Excel workbook.", "file");
    }
    const plan = parseSheet(rows);
    if (plan.lines.length === 0)
      throw new UserError("No tanks were found. The sheet needs a line name row, then rows with a birth date in column B.");
    if (form.get("mode") !== "commit") return { data: { plan } };
    const result = await applyImport(plan, admin.id);
    revalidatePath("/", "layout");
    return { data: { result } };
  });
}
