import { FishLogo } from "@/components/ui";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-brand-50 via-white to-sky-50 px-4 py-12">
      <div aria-hidden className="pointer-events-none absolute -top-40 -right-40 h-96 w-96 rounded-full bg-brand-200/40 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-sky-200/40 blur-3xl" />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <FishLogo className="h-14 w-14 drop-shadow-sm" />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">Zebrafish Maintenance</h1>
          <p className="mt-1 text-sm text-slate-500">Breeding, tanks and facility notes for your lab</p>
        </div>
        {children}
      </div>
    </main>
  );
}
