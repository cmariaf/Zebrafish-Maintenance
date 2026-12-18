import { requireUser } from "@/lib/auth/guards";
import { bellFor } from "@/lib/services/alerts";
import { getSettings } from "@/lib/services/settings";
import { Sidebar, TabBar } from "@/components/nav";
import { TopBar } from "@/components/top-bar";
import { ChangePasswordCard } from "./account/change-password";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [settings, bell] = await Promise.all([getSettings(), bellFor(user)]);
  const isAdmin = user.role === "admin";

  return (
    <div className="min-h-screen">
      <Sidebar isAdmin={isAdmin} name={user.displayName} username={user.username} labName={settings.labName} />
      <div className="lg:pl-64">
        <TopBar initial={bell} name={user.displayName} isAdmin={isAdmin} title={settings.labName} />
        <main className="pb-safe mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          {user.mustChangePassword ? (
            <div className="mx-auto max-w-lg">
              <h1 className="mb-2 text-2xl font-bold">Choose a new password</h1>
              <p className="mb-6 text-slate-500">
                An admin reset your password. Please choose a new one before you continue.
              </p>
              <ChangePasswordCard currentLabel="Temporary password" forced />
            </div>
          ) : (
            children
          )}
        </main>
      </div>
      <TabBar />
    </div>
  );
}
