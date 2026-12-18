"use client";

import { tankLifecycleAction } from "@/app/actions/tanks";
import { ActionForm, Field, Input } from "@/components/form";
import { buttonClass } from "@/components/ui";

export function Lifecycle({ id, stage, status, today }: { id: number; stage: "adult" | "fry"; status: string; today: string }) {
  const confirmClick = (message: string) => (e: React.MouseEvent) => {
    if (!window.confirm(message)) e.preventDefault();
  };
  return (
    <ActionForm action={tankLifecycleAction} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      {status === "active" ? (
        <>
          <Field label="Date" name="on">
            <Input name="on" type="date" defaultValue={today} max={today} />
          </Field>
          <div className="flex flex-wrap gap-2">
            {stage === "fry" && (
              <button name="action" value="move" className={buttonClass("primary", "sm")}>
                Move to adult side
              </button>
            )}
            <button
              name="action"
              value="sacrifice"
              className={buttonClass("secondary", "sm")}
              onClick={confirmClick("Mark this tank as sacrificed? It will leave the active list.")}
            >
              Mark sacrificed
            </button>
            <button
              name="action"
              value="retire"
              className={buttonClass("secondary", "sm")}
              onClick={confirmClick("Retire this tank (e.g. fish given away or tank merged)?")}
            >
              Retire
            </button>
          </div>
        </>
      ) : (
        <button name="action" value="reactivate" className={buttonClass("secondary", "sm")}>
          Make active again
        </button>
      )}
      <div className="border-t border-slate-100 pt-3">
        <button
          name="action"
          value="delete"
          className="text-sm font-medium text-rose-600 hover:underline"
          onClick={confirmClick("Delete this tank and its whole breeding history? This cannot be undone. (Use “Mark sacrificed” to keep the history.)")}
        >
          Delete tank permanently
        </button>
      </div>
    </ActionForm>
  );
}
