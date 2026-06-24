"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Rss,
  Bot,
  Pill,
  MoreHorizontal,
  Calendar,
  LineChart,
  Settings,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/feed", label: "Feed", icon: Rss },
  { href: "/dashboard/ai", label: "AI", icon: Bot },
  { href: "/dashboard/medications", label: "Meds", icon: Pill },
];

const moreItems = [
  { href: "/dashboard/appointments", label: "Appointments", icon: Calendar },
  { href: "/dashboard/insights", label: "Intelligence", icon: LineChart },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

/**
 * Mobile-only bottom tab bar (the sidebar is hidden on < md). The "More" tab
 * opens a small sheet for the lower-priority destinations so the bar stays at
 * five touch targets.
 */
export function BottomNav() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = moreItems.some((i) => pathname.startsWith(i.href));

  return (
    <>
      {moreOpen && (
        <button
          aria-label="Close menu"
          onClick={() => setMoreOpen(false)}
          className="fixed inset-0 z-40 bg-background/60 backdrop-blur-sm md:hidden animate-fade-up"
        />
      )}

      {moreOpen && (
        <div className="fixed bottom-[4.5rem] left-3 right-3 z-50 md:hidden animate-fade-up">
          <div className="surface hud-frame rounded-2xl p-2">
            {moreItems.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-4 py-3 text-sm transition-colors",
                    active
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      )}

      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-primary/15 bg-card/80 backdrop-blur-xl md:hidden">
        <div className="mx-auto flex max-w-lg items-stretch justify-around px-2 pb-[env(safe-area-inset-bottom)]">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.exact
              ? pathname === tab.href
              : pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--guardian-cyan))]" />
                )}
                <Icon className={cn("h-5 w-5 transition-transform", active && "scale-110")} />
                <span className="font-medium tracking-wide">{tab.label}</span>
              </Link>
            );
          })}

          <button
            onClick={() => setMoreOpen((v) => !v)}
            className={cn(
              "relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] transition-colors",
              moreActive || moreOpen ? "text-primary" : "text-muted-foreground",
            )}
          >
            {moreActive && (
              <span className="absolute top-0 h-0.5 w-8 rounded-full bg-primary shadow-[0_0_8px_hsl(var(--guardian-cyan))]" />
            )}
            {moreOpen ? <X className="h-5 w-5" /> : <MoreHorizontal className="h-5 w-5" />}
            <span className="font-medium tracking-wide">More</span>
          </button>
        </div>
      </nav>
    </>
  );
}
