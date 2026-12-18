import Link from "next/link";
import { FishLogo, buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <FishLogo className="h-14 w-14" />
      <h1 className="mt-4 text-2xl font-bold">This page swam away</h1>
      <p className="mt-1 text-slate-500">It doesn&apos;t exist, or it was deleted.</p>
      <Link href="/" className={buttonClass("primary", "md", "mt-6")}>
        Back to dashboard
      </Link>
    </main>
  );
}
