"use client";

import { useActionState } from "react";
import { KeyRound } from "lucide-react";
import { memberAction } from "@/app/actions/admin";
import { ActionButton, SubmitButton } from "@/components/form";
import { Time } from "@/components/time";
import { Avatar, Badge } from "@/components/ui";
import type { ActionState } from "@/lib/action";

interface Member {
  id: number;
  username: string;
  displayName: string;
  email: string;
  role: "admin" | "member";
  status: "pending" | "active" | "disabled";
  mustChangePassword: boolean;
  createdAt: string;
}

export function MemberList({ users, meId }: { users: Member[]; meId: number }) {
  return (
    <ul className="divide-y divide-slate-100">
      {users.map((u) => (
        <li key={u.id} className="px-5 py-4">
          <div className="flex flex-wrap items-start gap-3">
            <Avatar name={u.displayName} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{u.displayName}</span>
                {u.id === meId && <Badge>You</Badge>}
                {u.role === "admin" && <Badge tone="brand">Admin</Badge>}
                {u.status === "pending" && <Badge tone="amber">Waiting for approval</Badge>}
                {u.status === "disabled" && <Badge tone="red">Disabled</Badge>}
                {u.mustChangePassword && <Badge tone="violet">Temporary password</Badge>}
              </div>
              <p className="truncate text-sm text-slate-500">
                @{u.username} · {u.email}
              </p>
              <p className="text-xs text-slate-400">
                Joined <Time iso={u.createdAt} />
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 pl-12">
            {u.status === "pending" ? (
              <>
                <ActionButton action={memberAction} fields={{ id: u.id, action: "approve" }} variant="primary">
                  Approve
                </ActionButton>
                <ActionButton action={memberAction} fields={{ id: u.id, action: "reject" }} confirm={`Reject and delete ${u.displayName}'s sign-up?`}>
                  Reject
                </ActionButton>
              </>
            ) : u.id !== meId ? (
              <>
                {u.role === "member" ? (
                  <ActionButton
                    action={memberAction}
                    fields={{ id: u.id, action: "make-admin" }}
                    confirm={`Make ${u.displayName} an admin? Admins can manage tanks, members and settings.`}
                  >
                    Make admin
                  </ActionButton>
                ) : (
                  <ActionButton action={memberAction} fields={{ id: u.id, action: "make-member" }} confirm={`Remove admin rights from ${u.displayName}?`}>
                    Remove admin
                  </ActionButton>
                )}
                {u.status === "active" ? (
                  <ActionButton action={memberAction} fields={{ id: u.id, action: "disable" }} confirm={`Disable ${u.displayName}? They will be signed out and can't sign in.`}>
                    Disable
                  </ActionButton>
                ) : (
                  <ActionButton action={memberAction} fields={{ id: u.id, action: "enable" }}>
                    Enable
                  </ActionButton>
                )}
                <ResetPassword id={u.id} name={u.displayName} />
              </>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

function ResetPassword({ id, name }: { id: number; name: string }) {
  const [state, action] = useActionState(memberAction, {} as ActionState);
  const temp = state.ok ? (state.data?.tempPassword as string | undefined) : undefined;
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(`Reset ${name}'s password? They will be signed out and must choose a new one.`)) e.preventDefault();
      }}
      className="contents"
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="action" value="reset-password" />
      <SubmitButton variant="secondary" size="sm">
        <KeyRound className="h-3.5 w-3.5" /> Reset password
      </SubmitButton>
      {temp && (
        <p className="basis-full rounded-lg bg-violet-50 px-3 py-2 text-sm text-violet-900">
          Temporary password for {name}: <code className="rounded bg-white px-1.5 py-0.5 font-mono font-semibold select-all">{temp}</code>
          <span className="block text-xs text-violet-700">Give it to them in person. It is shown only once.</span>
        </p>
      )}
      {state.error && <p className="basis-full text-sm text-rose-600">{state.error}</p>}
    </form>
  );
}
