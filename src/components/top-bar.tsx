"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePoll } from "./use-poll";
import { AlertTriangle, Bell, CheckCircle2, Clock, Info, LogOut, MessageCircle, Settings2, Shield } from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import type { BellData } from "@/lib/services/alerts";
import { Avatar, FishLogo, cx } from "./ui";

const POLL_MS = 60_000;

export function TopBar({
  initial,
  name,
  isAdmin,
  title,
}: {
  initial: BellData;
  name: string;
  isAdmin: boolean;
  title: string;
}) {
  const pathname = usePathname();
  // Re-checked every minute, and on every page change (the path is only there to trigger a reload).
  const { data } = usePoll<BellData>(`/api/bell?at=${encodeURIComponent(pathname)}`, POLL_MS, initial);

  // Register the service worker (needed for push notifications and "Add to Home Screen").
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="flex h-14 items-center gap-2 px-4 sm:px-6 lg:h-16 lg:px-8">
        <Link href="/" className="flex items-center gap-2 lg:hidden" aria-label="Dashboard">
          <FishLogo className="h-8 w-8" />
          <span className="max-w-[10rem] truncate text-sm font-semibold">{title}</span>
        </Link>
        <div className="flex-1" />
        <Link
          href="/messages"
          className="relative rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          aria-label={`Messages${data.unreadMessages ? `, ${data.unreadMessages} unread` : ""}`}
        >
          <MessageCircle className="h-6 w-6" />
          {data.unreadMessages > 0 && <Dot n={data.unreadMessages} />}
        </Link>
        <BellMenu data={data} />
        <UserMenu name={name} isAdmin={isAdmin} />
      </div>
    </header>
  );
}

function Dot({ n, tone = "red" }: { n: number; tone?: "red" | "amber" }) {
  return (
    <span
      className={cx(
        "absolute top-0.5 right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white ring-2 ring-white",
        tone === "red" ? "bg-rose-500" : "bg-amber-500",
      )}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    close();
  }, [pathname, close]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

function BellMenu({ data }: { data: BellData }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const badge = data.count > 0 ? data.count : data.dueSoon;
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-full p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        aria-label={`Notifications${badge ? `, ${badge}` : ""}`}
        aria-expanded={open}
      >
        <Bell className="h-6 w-6" />
        {badge > 0 && <Dot n={badge} tone={data.count > 0 ? "red" : "amber"} />}
      </button>
      {open && (
        <div className="fixed inset-x-2 top-16 z-40 max-h-[75vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="font-semibold">Notifications</p>
            <p className="text-xs text-slate-500">
              {data.overdue} overdue · {data.dueSoon} due soon
            </p>
          </div>
          <ul className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
            {data.items.length === 0 && (
              <li className="flex flex-col items-center px-4 py-10 text-center text-sm text-slate-500">
                <CheckCircle2 className="mb-2 h-8 w-8 text-emerald-500" />
                All caught up. Nothing is due.
              </li>
            )}
            {data.items.map((item) => (
              <li key={item.id}>
                <Link href={item.href} className="flex gap-3 px-4 py-3 hover:bg-slate-50">
                  <span className="mt-0.5">
                    {item.level === "overdue" ? (
                      <AlertTriangle className="h-5 w-5 text-rose-500" />
                    ) : item.level === "due_soon" ? (
                      <Clock className="h-5 w-5 text-amber-500" />
                    ) : (
                      <Info className="h-5 w-5 text-brand-600" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-slate-900">{item.title}</span>
                    <span className="block text-xs text-slate-500">{item.detail}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function UserMenu({ name, isAdmin }: { name: string; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  return (
    <div className="relative lg:hidden" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="ml-1 rounded-full" aria-label="Account menu" aria-expanded={open}>
        <Avatar name={name} size="sm" />
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-40 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
          <p className="truncate px-4 py-2 text-sm font-medium">{name}</p>
          <Link href="/account" className="flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
            <Settings2 className="h-4 w-4" /> Account & notifications
          </Link>
          {isAdmin && (
            <Link href="/admin" className="flex items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
              <Shield className="h-4 w-4" /> Admin
            </Link>
          )}
          <form action={logoutAction}>
            <button className="flex w-full items-center gap-2 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
