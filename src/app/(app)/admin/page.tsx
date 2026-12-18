import type { Metadata } from "next";
import { Download, Upload } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { getSettings } from "@/lib/services/settings";
import { listUsers } from "@/lib/services/users";
import { Card, CardHeader, LinkButton, PageHeader } from "@/components/ui";
import { MemberList } from "./members";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const me = await requireAdmin();
  const [users, settings] = await Promise.all([listUsers(), getSettings()]);
  const pending = users.filter((u) => u.status === "pending").length;
  return (
    <>
      <PageHeader
        title="Admin"
        description="Approve members, choose admins and set the lab's schedule rules."
        action={
          <>
            <a href="/api/export/breeding.csv" className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
              <Download className="h-4 w-4" /> Breeding CSV
            </a>
            <LinkButton href="/admin/import" variant="secondary">
              <Upload className="h-4 w-4" /> Import spreadsheet
            </LinkButton>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="overflow-hidden lg:col-span-3">
          <CardHeader
            title="Members"
            description={pending ? `${pending} waiting for approval` : `${users.length} account${users.length === 1 ? "" : "s"}`}
          />
          <MemberList
            meId={me.id}
            users={users.map((u) => ({ ...u, createdAt: u.createdAt.toISOString() }))}
          />
        </Card>
        <Card className="h-fit lg:col-span-2">
          <CardHeader title="Lab settings" description="Applies to every tank" />
          <div className="p-5">
            <SettingsForm settings={settings} timeZones={Intl.supportedValuesOf("timeZone")} />
          </div>
        </Card>
      </div>
    </>
  );
}
