"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { runAction, type ActionState } from "@/lib/action";
import { adminOrThrow, userOrThrow } from "@/lib/auth/guards";
import { UserError } from "@/lib/errors";
import { deleteBreedingEvent, logBreeding } from "@/lib/services/breeding";
import { labToday } from "@/lib/services/settings";
import * as tanks from "@/lib/services/tanks";
import { checkbox, formObject, id, isoDate, lineSchema, optionalText, outcome, tankSchema } from "@/lib/validation";

function refresh() {
  revalidatePath("/", "layout");
}

export async function createLineAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    await adminOrThrow();
    await tanks.createLine(lineSchema.parse(formObject(form)));
    refresh();
    return { message: "Line added." };
  });
}

export async function updateLineAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    await adminOrThrow();
    const data = formObject(form);
    const input = lineSchema.extend({ id, archived: checkbox }).parse(data);
    await tanks.updateLine(input.id, input);
    refresh();
    return { message: "Line saved." };
  });
}

export async function createTankAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  let newId = 0;
  const res = await runAction(async () => {
    const user = await adminOrThrow();
    const input = tankSchema.parse(formObject(form));
    if (input.birthDate > (await labToday())) throw new UserError("The birth date can't be in the future.", "birthDate");
    newId = await tanks.createTank(input, user.id);
    refresh();
  });
  if (res.ok) redirect(`/tanks/${newId}?created=1`);
  return res;
}

export async function updateTankAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    await adminOrThrow();
    const input = tankSchema.extend({ id }).parse(formObject(form));
    if (input.birthDate > (await labToday())) throw new UserError("The birth date can't be in the future.", "birthDate");
    await tanks.updateTank(input.id, input);
    refresh();
    return { message: "Tank saved." };
  });
}

const lifecycleSchema = z.object({
  id,
  action: z.enum(["move", "sacrifice", "retire", "reactivate", "delete"]),
  on: isoDate.optional(),
});

export async function tankLifecycleAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  let deleted = false;
  const res = await runAction(async () => {
    await adminOrThrow();
    const input = lifecycleSchema.parse(formObject(form));
    const today = await labToday();
    const on = input.on ?? today;
    if (on > today) throw new UserError("The date can't be in the future.", "on");
    switch (input.action) {
      case "move":
        await tanks.moveToAdult(input.id, on);
        break;
      case "sacrifice":
        await tanks.endTank(input.id, "sacrificed", on);
        break;
      case "retire":
        await tanks.endTank(input.id, "retired", on);
        break;
      case "reactivate":
        await tanks.reactivateTank(input.id);
        break;
      case "delete":
        await tanks.deleteTank(input.id);
        deleted = true;
        break;
    }
    refresh();
    const messages = {
      move: "Moved to the adult side.",
      sacrifice: "Marked as sacrificed.",
      retire: "Marked as retired.",
      reactivate: "Tank is active again.",
      delete: "Tank deleted.",
    };
    return { message: messages[input.action] };
  });
  if (res.ok && deleted) redirect("/tanks");
  return res;
}

export async function logBreedingAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  let count = 0;
  const res = await runAction(async () => {
    const user = await userOrThrow();
    const bredOn = isoDate.parse(form.get("bredOn"));
    if (bredOn > (await labToday())) throw new UserError("The breeding date can't be in the future.", "bredOn");
    const entries = form
      .getAll("tankId")
      .map((raw) => {
        const tankId = id.parse(raw);
        const result = form.get(`outcome-${tankId}`);
        if (!result) return null;
        return {
          tankId,
          outcome: outcome.parse(result),
          notes: optionalText(1000).parse(form.get(`notes-${tankId}`)),
        };
      })
      .filter((e) => e !== null);
    count = await logBreeding(user.id, bredOn, entries);
    refresh();
  });
  if (res.ok) {
    const back = String(form.get("returnTo") ?? "/");
    redirect(`${back.startsWith("/tanks/") ? back : "/"}?logged=${count}`);
  }
  return res;
}

export async function deleteBreedingAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  return runAction(async () => {
    const user = await userOrThrow();
    await deleteBreedingEvent(id.parse(form.get("id")), user);
    refresh();
    return { message: "Entry deleted." };
  });
}
