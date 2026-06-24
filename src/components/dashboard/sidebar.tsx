"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Pill,
  Calendar,
  Settings,
  LineChart,
  Activity,
  Rss,
  Bot,
} from "lucide-react";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/feed", label: "Activity", icon: Rss },
  { href: "/dashboard/ai", label: "AI Copilot", icon: Bot },
  { href: "/dashboard/medications", label: "Medications", icon: Pill },
  { href: "/dashboard/appointments", label: "Appointments", icon: Calendar },
  { href: "/dashboard/insights", label: "Intelligence", icon: LineChart },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ email, caregiverName }: { email: string; caregiverName?: string }) {
  const pathname = usePathname();

  return (
    <aside className="w-60 shrink-0 border-r border-primary/15 bg-card/55 backdrop-blur-xl flex flex-col shadow-[1px_0_24px_-12px_hsl(var(--guardian-cyan)/0.5)]">
      <div className="p-6 border-b border-border">
        <div className="flex items-center gap-2 mb-4">
          <Activity className="h-4 w-4 text-primary" />
          <span className="terminal text-[10px] uppercase tracking-[0.22em] text-primary">
            Monitoring
          </span>
        </div>
        {caregiverName && (
          <p className="font-display text-sm font-semibold truncate mb-0.5" title={caregiverName}>
            {caregiverName}
          </p>
        )}
        <p className="terminal text-xs text-muted-foreground truncate" title={email}>
          {caregiverName ? email : `Active: ${email.split("@")[0]}`}
        </p>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {nav.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all relative",
                active
                  ? "bg-primary/10 text-primary font-medium"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              {active && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-0.5 bg-primary rounded-r shadow-[0_0_8px_hsl(var(--guardian-cyan))]" />
              )}
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="px-3 py-4 border-t border-border">
        <Link
          href="/dashboard/settings"
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-all"
        >
          <Settings className="h-4 w-4" />
          Account &amp; Settings
        </Link>
      </div>
    </aside>
  );
}