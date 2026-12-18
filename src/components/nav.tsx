"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  Fish,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  MessagesSquare,
  Settings2,
  Shield,
  Waves,
} from "lucide-react";
import { logoutAction } from "@/app/actions/auth";
import { Avatar, cx } from "./ui";

const MAIN = [
  { href: "/", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/breed", label: "Log breeding", short: "Breed", icon: Fish },
  { href: "/tanks", label: "Tanks", short: "Tanks", icon: Waves },
  { href: "/chat", label: "Lab chat", short: "Chat", icon: MessagesSquare },
  { href: "/messages", label: "Messages", short: "Messages", icon: MessageCircle },
  { href: "/facility", label: "Facility log", short: "Facility", icon: ClipboardList },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

export function Sidebar({ isAdmin, name, username, labName }: { isAdmin: boolean; name: string; username: string; labName: string }) {
  const pathname = usePathname();
  const items = isAdmin ? [...MAIN, { href: "/admin", label: "Admin", short: "Admin", icon: Shield }] : MAIN;
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
      <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5">
        <FishMark />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{labName}</p>
          <p className="text-xs text-slate-500">Zebrafish Maintenance</p>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Main">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-brand-50 text-brand-800" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
              )}
            >
              <Icon className={cx("h-5 w-5", active ? "text-brand-600" : "text-slate-400")} aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-slate-100 p-3">
        <Link
          href="/account"
          className={cx(
            "flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-slate-50",
            isActive(pathname, "/account") && "bg-slate-50",
          )}
        >
          <Avatar name={name} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-slate-900">{name}</p>
            <p className="truncate text-xs text-slate-500">@{username}</p>
          </div>
          <Settings2 className="h-4 w-4 text-slate-400" aria-hidden />
        </Link>
        <form action={logoutAction}>
          <button className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-50 hover:text-slate-900">
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}

/** Phone tab bar with the five most used sections. */
export function TabBar() {
  const pathname = usePathname();
  const items = MAIN.filter((i) => i.href !== "/messages");
  return (
    <nav
      aria-label="Main"
      className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5">
        {items.map(({ href, short, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium",
                active ? "text-brand-700" : "text-slate-500",
              )}
            >
              <Icon className={cx("h-6 w-6", active ? "text-brand-600" : "text-slate-400")} aria-hidden />
              {short}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function FishMark() {
  return (
    <svg viewBox="0 0 64 64" className="h-9 w-9 shrink-0" aria-hidden>
      <rect width="64" height="64" rx="16" fill="#0891b2" />
      <path d="M14 32c6-9 15-13 24-11 4 1 7 3 9 5l7-6v24l-7-6c-2 2-5 4-9 5-9 2-18-2-24-11z" fill="#ecfeff" />
      <path d="M23 28.5h20M21 32h24M23 35.5h20" stroke="#0891b2" strokeWidth="1.8" strokeLinecap="round" opacity=".6" />
      <circle cx="20" cy="30" r="2.2" fill="#0e7490" />
    </svg>
  );
}
