"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Radar,
  Cpu,
  TrendingUp,
  Sparkles,
  AlertTriangle,
  Wrench,
  ScrollText,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/admin", label: "Fleet Overview", icon: Radar },
  { href: "/admin/devices", label: "Devices", icon: Cpu },
  { href: "/admin/trends", label: "Fleet Trends", icon: TrendingUp },
  { href: "/admin/triage", label: "AI Triage", icon: Sparkles },
  { href: "/admin/errors", label: "Hardware Errors", icon: AlertTriangle },
  { href: "/admin/dispatch", label: "Technician Dispatch", icon: Wrench },
  { href: "/admin/audit", label: "Audit Log", icon: ScrollText },
];

export function AdminSidebar({ email, adminName }: { email: string; adminName?: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <aside className="w-60 shrink-0 border-r border-amber-500/20 bg-card/55 backdrop-blur-xl flex flex-col shadow-[1px_0_24px_-12px_hsl(38_92%_50%/0.5)]">
      <div className="p-6 border-b border-border">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="h-4 w-4 text-amber-500" />
          <span className="terminal text-[10px] uppercase tracking-[0.22em] text-amber-500">
            Fleet Control
          </span>
        </div>
        {adminName && (
          <p className="font-display text-sm font-semibold truncate mb-0.5" title={adminName}>
            {adminName}
          </p>
        )}
        <p className="terminal text-xs text-muted-foreground truncate" title={email}>
          {adminName ? email : `Admin: ${email.split("@")[0]}`}
        </p>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {nav.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all relative",
                active
                  ? "bg-amber-500/10 text-amber-500 font-medium"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
              )}
            >
              {active && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-0.5 bg-amber-500 rounded-r shadow-[0_0_8px_hsl(38_92%_50%)]" />
              )}
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Scope reminder — admins never touch medical data (PDPA boundary). */}
      <div className="mx-3 mb-3 rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5">
        <p className="terminal text-[9px] uppercase tracking-[0.2em] text-muted-foreground/80 leading-relaxed">
          Hardware scope only · no patient medical data
        </p>
      </div>

      <div className="px-3 py-4 border-t border-border">
        <button
          onClick={signOut}
          className="flex w-full items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-all"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
