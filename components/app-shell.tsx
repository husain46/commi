"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "./logo";
import { LogoutButton } from "./logout-button";
import { QuickAddButton, QuickAddLead } from "./quick-add-lead";
import { CalendarIcon, LeadsIcon, MeetingsIcon, MoneyIcon, MoreIcon, ReviewIcon, ScheduleIcon, TodayIcon } from "./nav-icons";

const NAV = [
  { href: "/", label: "Home", Icon: TodayIcon },
  { href: "/leads", label: "Leads", Icon: LeadsIcon },
  { href: "/schedule", label: "Schedule", Icon: ScheduleIcon },
  { href: "/money", label: "Money", Icon: MoneyIcon },
] as const;

// Less used pages: in the sidebar on laptop, under "More" on phone.
const MORE = [
  { href: "/meetings", label: "Meetings", Icon: MeetingsIcon },
  { href: "/calendar", label: "Calendar", Icon: CalendarIcon },
  { href: "/review", label: "Review", Icon: ReviewIcon },
] as const;
const SIDEBAR = [...NAV.slice(0, 3), MORE[0], MORE[1], NAV[3], MORE[2]];

const pillSpring = { type: "spring", stiffness: 420, damping: 34 } as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh md:flex print:block">
      {/* ---------- Desktop sidebar ---------- */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line px-4 py-6 md:flex print:hidden">
        <Link href="/" className="px-2">
          <Logo />
        </Link>

        <nav className="mt-10 flex flex-col gap-1">
          {SIDEBAR.map(({ href, label, Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active ? "text-chiffon" : "text-muted hover:text-ink"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-pill"
                    transition={pillSpring}
                    className="absolute inset-0 rounded-xl border border-line bg-card"
                  />
                )}
                {active && (
                  <motion.span
                    layoutId="sidebar-bar"
                    transition={pillSpring}
                    className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-accent"
                  />
                )}
                <Icon className="relative" />
                <span className="relative">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-8">
          <QuickAddButton />
        </div>

        <div className="mt-auto border-t border-line pt-4">
          <LogoutButton />
        </div>
      </aside>

      {/* ---------- Mobile top bar ---------- */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-base/80 px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-xl md:hidden print:hidden">
        <Link href="/">
          <Logo />
        </Link>
        <LogoutButton compact />
      </header>

      {/* ---------- Page ---------- */}
      <main className="min-w-0 flex-1 px-5 pb-[calc(9.5rem+env(safe-area-inset-bottom))] pt-6 md:px-10 md:pb-12 md:pt-10 print:p-0">
        <div className="mx-auto w-full max-w-5xl">{children}</div>
      </main>

      <QuickAddLead />

      {/* ---------- Mobile bottom nav ---------- */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-base/85 print:hidden px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl md:hidden">
        <ul className="mx-auto flex max-w-md items-stretch justify-around">
          {NAV.map(({ href, label, Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  className={`relative flex flex-col items-center gap-1 rounded-2xl px-3 py-2 text-[11px] font-medium transition-colors ${
                    active ? "text-chiffon" : "text-muted"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="bottom-pill"
                      transition={pillSpring}
                      className="absolute inset-0 rounded-2xl bg-card"
                    />
                  )}
                  <motion.span
                    className="relative"
                    animate={{ y: active ? -1 : 0, scale: active ? 1.08 : 1 }}
                    transition={pillSpring}
                  >
                    <Icon className={active ? "text-accent-soft" : undefined} />
                  </motion.span>
                  <span className="relative">{label}</span>
                </Link>
              </li>
            );
          })}
          <li className="flex-1">
            <MoreMenu pathname={pathname} />
          </li>
        </ul>
      </nav>
    </div>
  );
}

// Phone: "More" → small menu above the bottom nav (Meetings, …).
function MoreMenu({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const active = MORE.some((m) => isActive(pathname, m.href));

  // Close after navigating.
  const [prevPath, setPrevPath] = useState(pathname);
  if (pathname !== prevPath) {
    setPrevPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`relative flex w-full flex-col items-center gap-1 rounded-2xl px-3 py-2 text-[11px] font-medium transition-colors ${
          active || open ? "text-chiffon" : "text-muted"
        }`}
      >
        {active && (
          <motion.span layoutId="bottom-pill" transition={pillSpring} className="absolute inset-0 rounded-2xl bg-card" />
        )}
        <MoreIcon className={`relative ${active ? "text-accent-soft" : ""}`} />
        <span className="relative">More</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97, transition: { duration: 0.12 } }}
            transition={pillSpring}
            className="absolute bottom-full right-0 mb-3 w-48 origin-bottom-right overflow-hidden rounded-2xl border border-line bg-card p-1.5 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.9)]"
          >
            {MORE.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                role="menuitem"
                className={`flex h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors ${
                  isActive(pathname, href) ? "bg-base text-chiffon" : "text-ink hover:bg-base"
                }`}
              >
                <Icon className={isActive(pathname, href) ? "text-accent-soft" : "text-muted"} />
                {label}
              </Link>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
