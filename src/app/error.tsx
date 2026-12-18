"use client";

import { buttonClass } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="mt-1 max-w-md text-slate-500">
        Please try again. If it keeps happening, check your connection or tell your lab admin.
      </p>
      <button onClick={reset} className={buttonClass("primary", "md", "mt-6")}>
        Try again
      </button>
    </main>
  );
}
