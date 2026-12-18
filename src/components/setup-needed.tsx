import { CheckCircle2, Circle } from "lucide-react";
import { FishLogo } from "./ui";

/** Shown instead of the app until the required settings exist (e.g. right after the first deployment). */
export function SetupNeeded({ missing }: { missing: string[] }) {
  const steps = [
    {
      key: "database",
      title: "Connect a database",
      body: (
        <>
          In your Vercel project open <b>Storage → Create Database → Neon</b> and connect it to this project.
          Elsewhere, set <code>DATABASE_URL</code>.
        </>
      ),
    },
    {
      key: "domains",
      title: "Set your institution's email domain",
      body: (
        <>
          Add the environment variable <code>ALLOWED_EMAIL_DOMAINS</code>, e.g. <code>university.edu</code>.
        </>
      ),
    },
  ];
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-white to-sky-50 px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <FishLogo className="h-12 w-12" />
        <h1 className="mt-4 text-2xl font-bold">Almost there</h1>
        <p className="mt-1 text-slate-600">The app is deployed. Finish these steps, then redeploy:</p>
        <ol className="mt-6 space-y-4">
          {steps.map((s) => {
            const done = !missing.includes(s.key);
            return (
              <li key={s.key} className="flex gap-3">
                {done ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" /> : <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-300" />}
                <div>
                  <p className={done ? "font-medium text-slate-400 line-through" : "font-medium"}>{s.title}</p>
                  {!done && <p className="mt-0.5 text-sm text-slate-600 [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1">{s.body}</p>}
                </div>
              </li>
            );
          })}
          <li className="flex gap-3">
            <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-300" />
            <div>
              <p className="font-medium">Redeploy</p>
              <p className="mt-0.5 text-sm text-slate-600">
                Settings only apply to new deployments: in Vercel open <b>Deployments</b>, click <b>⋯</b> on the latest one and choose <b>Redeploy</b>.
              </p>
            </div>
          </li>
        </ol>
      </div>
    </main>
  );
}
