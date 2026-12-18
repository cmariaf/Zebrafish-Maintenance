import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { requireUser } from "@/lib/auth/guards";
import { getVapidKeys } from "@/lib/services/push";
import { Badge, Card, CardHeader, PageHeader, buttonClass } from "@/components/ui";
import { ChangePasswordCard } from "./change-password";
import { ProfileForm } from "./profile-form";
import { PushToggle } from "./push-toggle";

export const metadata: Metadata = { title: "Account" };

export default async function AccountPage() {
  const user = await requireUser();
  const { publicKey } = await getVapidKeys();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Account"
        description={
          <span className="flex flex-wrap items-center gap-2">
            @{user.username} · {user.email} {user.role === "admin" && <Badge tone="brand">Admin</Badge>}
          </span>
        }
      />
      <Card>
        <CardHeader title="Notifications on this device" description="Get reminders and messages even when the app is closed." />
        <div className="p-5">
          <PushToggle publicKey={publicKey} />
        </div>
      </Card>
      <Card>
        <CardHeader title="Profile & notification preferences" />
        <div className="p-5">
          <ProfileForm
            displayName={user.displayName}
            notifyReminders={user.notifyReminders}
            notifyDms={user.notifyDms}
            notifyChat={user.notifyChat}
          />
        </div>
      </Card>
      <div>
        <h2 className="mb-3 font-semibold">Change password</h2>
        <ChangePasswordCard />
      </div>
      <form action={logoutAction}>
        <button className={buttonClass("secondary", "md", "w-full")}>
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </form>
    </div>
  );
}
