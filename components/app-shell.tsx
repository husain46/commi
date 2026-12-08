"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./logo";
import { LogoutButton } from "./logout-button";
import { LeadsIcon, MoneyIcon, ScheduleIcon, TodayIcon } from "./nav-icons";

const NAV = [
  { href: "/", label: "Home", Icon: TodayIcon },
  { href: "/leads", label: "Leads", Icon: LeadsIcon },
  { href: "/schedule", label: "Schedule", Icon: ScheduleIcon },
  { href: "/money", label: "Money", Icon: MoneyIcon },
] as const;

const pillSpring = { type: "spring", stiffness: 420, damping: 34 } as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh md:flex">
      {/* ---------- Desktop sidebar ---------- */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line px-4 py-6 md:flex">
        <Link href="/" className="px-2">
          <Logo />
        </Link>

        <nav className="mt-10 flex flex-col gap-1">
          {NAV.map(({ href, label, Icon }) => {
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

        <div className="mt-auto border-t border-line pt-4">
          <LogoutButton />
        </div>
      </aside>

      {/* ---------- Mobile top bar ---------- */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-base/80 px-5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur-xl md:hidden">
        <Link href="/">
          <Logo />
        </Link>
        <LogoutButton compact />
      </header>

      {/* ---------- Page ---------- */}
      <main className="min-w-0 flex-1 px-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-6 md:px-10 md:pb-12 md:pt-10">
        <div className="mx-auto w-full max-w-5xl">{children}</div>
      </main>

      {/* ---------- Mobile bottom nav ---------- */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-base/85 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-xl md:hidden">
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
        </ul>
      </nav>
    </div>
  );
}
