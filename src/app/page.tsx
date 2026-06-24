"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Lock,
  IdCard,
  Eye,
  EyeOff,
  ShieldCheck,
  HeartPulse,
  ArrowRight,
  Radio,
  Mail,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme-toggle";

export default function LoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"signin" | "signup">("signin");
  const [portal, setPortal] = useState<"caregiver" | "admin">("caregiver");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [pending, startTransition] = useTransition();

  // Guided magic-link flow: clicking the link opens a dedicated panel that
  // asks for the email first, then sends — and shows a "sent" confirmation.
  const [magicOpen, setMagicOpen] = useState(false);
  const [magicSent, setMagicSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const supabase = createClient();
      if (tab === "signin") {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          toast.error(error.message);
          return;
        }

        // Resolve the account's real role, then enforce that it matches the
        // selected portal — so the two login paths stay genuinely distinct.
        let role: "admin" | "caregiver" = "caregiver";
        if (data.user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", data.user.id)
            .single();
          if (profile?.role === "admin") role = "admin";
        }

        if (portal === "admin" && role !== "admin") {
          await supabase.auth.signOut();
          toast.error("This account isn't an admin — use the Caregiver portal.");
          return;
        }
        if (portal === "caregiver" && role === "admin") {
          await supabase.auth.signOut();
          toast.error("Admin account — switch to the Admin portal to sign in.");
          return;
        }

        toast.success("Session initialized");
        router.push(role === "admin" ? "/admin" : "/dashboard");
        router.refresh();
      } else {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) {
          toast.error(error.message);
          return;
        }
        toast.success("Account created — check your inbox to verify");
        setTab("signin");
      }
    });
  };

  const handleGoogle = () => {
    startTransition(async () => {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          // Force Google to show the account picker every time instead of
          // silently reusing the one session you're already logged into.
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) toast.error(error.message);
    });
  };

  const handleMagicLink = () => {
    if (!email) {
      toast.error("Enter your email first");
      return;
    }
    startTransition(async () => {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Check your inbox for the login link");
      setMagicSent(true);
    });
  };

  // Close the magic-link panel and reset it back to its initial state.
  const closeMagic = () => {
    setMagicOpen(false);
    setMagicSent(false);
  };

  // Admins are provisioned (no self-signup), so the Admin portal is sign-in only.
  const selectPortal = (p: "caregiver" | "admin") => {
    setPortal(p);
    if (p === "admin") setTab("signin");
  };

  return (
    <main className="relative min-h-screen overflow-hidden flex items-center justify-center px-4 py-10">
      <CommandDeckBackdrop />

      <div
        className="absolute right-4 sm:right-6 z-30"
        // Clear the phone status bar / notch so the toggle is tappable.
        style={{ top: "calc(env(safe-area-inset-top) + 1rem)" }}
      >
        <ThemeToggle />
      </div>

      {/* Status rail — top-left HUD readout */}
      <div
        className="absolute left-6 z-20 hidden sm:flex items-center gap-2 terminal text-[10px] uppercase tracking-[0.3em] text-muted-foreground"
        style={{ top: "calc(env(safe-area-inset-top) + 1.5rem)" }}
      >
        <span className="pulse-dot" />
        Guardian Core · Online
      </div>

      <div className="relative z-10 grid w-full max-w-5xl items-stretch gap-6 lg:gap-10 lg:grid-cols-[1.05fr_minmax(380px,440px)]">
        {/* ── Condensed hero (phones / tablets) ── */}
        <MobileHero />

        {/* ── Hero / live monitoring panel (desktop) ── */}
        <HeroPanel />

        {/* ── Auth console ── */}
        <AuthCard
          portal={portal}
          onPortal={selectPortal}
          tab={tab}
          setTab={setTab}
          email={email}
          setEmail={setEmail}
          password={password}
          setPassword={setPassword}
          showPwd={showPwd}
          setShowPwd={setShowPwd}
          pending={pending}
          onSubmit={handleSubmit}
          onGoogle={handleGoogle}
          onMagicLink={handleMagicLink}
          magicOpen={magicOpen}
          openMagic={() => setMagicOpen(true)}
          closeMagic={closeMagic}
          magicSent={magicSent}
        />
      </div>
    </main>
  );
}

/* ───────────────────────── Auth card ───────────────────────── */

function AuthCard({
  portal,
  onPortal,
  tab,
  setTab,
  email,
  setEmail,
  password,
  setPassword,
  showPwd,
  setShowPwd,
  pending,
  onSubmit,
  onGoogle,
  onMagicLink,
  magicOpen,
  openMagic,
  closeMagic,
  magicSent,
}: {
  portal: "caregiver" | "admin";
  onPortal: (p: "caregiver" | "admin") => void;
  tab: "signin" | "signup";
  setTab: (t: "signin" | "signup") => void;
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  showPwd: boolean;
  setShowPwd: (v: boolean) => void;
  pending: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onGoogle: () => void;
  onMagicLink: () => void;
  magicOpen: boolean;
  openMagic: () => void;
  closeMagic: () => void;
  magicSent: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  // Cursor-tracked spotlight glow across the glass.
  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - r.left}px`);
    el.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMove}
      className="group glass-panel hud-frame holo scan-frame relative overflow-hidden px-6 py-8 sm:px-8 sm:py-9 opacity-0 animate-fade-up [animation-delay:120ms]"
    >
      {/* Cursor spotlight */}
      <div
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(220px circle at var(--mx,50%) var(--my,0%), hsl(var(--guardian-cyan)/0.14), transparent 70%)",
        }}
      />

      <div className="relative z-10">
        {/* Portal selector — which actor is signing in (Caregiver vs Admin) */}
        <div className="relative mb-6 flex rounded-lg border border-border/70 bg-muted/30 p-1">
          {([
            { key: "caregiver", label: "Caregiver", Icon: HeartPulse },
            { key: "admin", label: "Admin", Icon: ShieldCheck },
          ] as const).map(({ key, label, Icon }) => {
            const active = portal === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onPortal(key)}
                className={`relative flex-1 rounded-md py-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors ${
                  active
                    ? key === "admin"
                      ? "text-black"
                      : "text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {active && (
                  <span
                    className={`absolute inset-0 rounded-md ${
                      key === "admin"
                        ? "bg-amber-500 shadow-[0_0_20px_-2px_hsl(38_92%_50%)]"
                        : "bg-primary shadow-[0_0_20px_-2px_hsl(var(--guardian-cyan))]"
                    }`}
                  />
                )}
                <span className="relative inline-flex items-center justify-center gap-1.5">
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Logo / radar */}
        <div className="mb-7 flex flex-col items-center">
          <RadarLogo />
          <h1 className="aurora-text font-display text-[2.75rem] font-extrabold leading-none tracking-tight">
            Guardian
          </h1>
          <p
            className={`mt-2 terminal text-[11px] uppercase tracking-[0.32em] ${
              portal === "admin" ? "text-amber-500/90" : "text-muted-foreground"
            }`}
          >
            {portal === "admin" ? "Fleet Control · Hardware Access" : "Secure Monitoring Access"}
          </p>
        </div>

        {/* Caregiver: sign-in / sign-up. Admin: sign-in only (provisioned). */}
        {portal === "caregiver" ? (
          <div className="relative mb-7 flex rounded-lg border border-border/70 bg-muted/30 p-1">
            {(["signin", "signup"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`relative flex-1 rounded-md py-2.5 text-[11px] font-semibold uppercase tracking-[0.22em] transition-colors ${
                  tab === t ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab === t && (
                  <span className="absolute inset-0 rounded-md bg-primary shadow-[0_0_20px_-2px_hsl(var(--guardian-cyan))]" />
                )}
                <span className="relative">{t === "signin" ? "Sign In" : "Sign Up"}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="mb-7 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2.5 text-center">
            <p className="terminal text-[10px] uppercase tracking-[0.18em] text-amber-500/90">
              Admin accounts are provisioned by the system
            </p>
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email">{portal === "admin" ? "Admin ID / Email" : "Caregiver ID / Email"}</Label>
            <div className="group relative">
              <IdCard className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70 transition-colors group-focus-within:text-primary" />
              <Input
                id="email"
                type="email"
                placeholder={portal === "admin" ? "admin@gmail.com" : "you@gmail.com"}
                className="terminal pl-10 transition-shadow focus-visible:shadow-[0_0_0_1px_hsl(var(--guardian-cyan)/0.5),0_0_22px_-6px_hsl(var(--guardian-cyan)/0.6)]"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Security Key</Label>
              {tab === "signin" && (
                <button
                  type="button"
                  className="text-[10px] uppercase tracking-wider text-primary hover:underline"
                >
                  Forgot?
                </button>
              )}
            </div>
            <div className="group relative">
              <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70 transition-colors group-focus-within:text-primary" />
              <Input
                id="password"
                type={showPwd ? "text" : "password"}
                placeholder="••••••••"
                className="terminal pl-10 pr-10 transition-shadow focus-visible:shadow-[0_0_0_1px_hsl(var(--guardian-cyan)/0.5),0_0_22px_-6px_hsl(var(--guardian-cyan)/0.6)]"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/70 hover:text-foreground"
                aria-label="Toggle password visibility"
              >
                {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={pending}
            className="group relative w-full overflow-hidden font-display text-base font-semibold tracking-wide"
          >
            {/* sweep shimmer on hover */}
            <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            <span className="relative flex items-center justify-center gap-2">
              {pending ? (
                <>
                  <Radio className="h-4 w-4 animate-spin" />
                  Authenticating…
                </>
              ) : (
                <>
                  {tab === "signin"
                    ? portal === "admin"
                      ? "Access Fleet Control"
                      : "Initialize Session"
                    : "Request Access"}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </>
              )}
            </span>
          </Button>

          {portal === "caregiver" && (
            <>
              <div className="my-1 flex items-center gap-3">
                <span className="h-px flex-1 bg-border" />
                <span className="terminal text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  or
                </span>
                <span className="h-px flex-1 bg-border" />
              </div>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full gap-2 border-zinc-300 bg-white font-display text-zinc-800 hover:bg-zinc-100"
                disabled={pending}
                onClick={onGoogle}
              >
                <GoogleIcon />
                {tab === "signin" ? "Continue with Google" : "Sign up with Google"}
              </Button>
              {!magicOpen ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={openMagic}
                  className="mx-auto flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-primary disabled:opacity-50"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Email me a login link instead
                </button>
              ) : (
                <div className="space-y-3 rounded-lg border border-primary/25 bg-primary/[0.04] p-4 animate-fade-up">
                  <div className="flex items-center justify-between">
                    <p className="terminal text-[10px] uppercase tracking-[0.18em] text-primary">
                      Magic link sign-in
                    </p>
                    <button
                      type="button"
                      onClick={closeMagic}
                      className="text-[10px] uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
                    >
                      ← Back
                    </button>
                  </div>

                  {magicSent ? (
                    // Step 2 — confirmation after the link has been sent.
                    <div className="space-y-2 py-1 text-center">
                      <Mail className="mx-auto h-6 w-6 text-primary" />
                      <p className="text-sm font-medium text-foreground">
                        Link sent — check your inbox
                      </p>
                      <p className="text-xs text-muted-foreground">
                        We emailed a one-tap login link to{" "}
                        <span className="text-foreground">{email}</span>.
                      </p>
                    </div>
                  ) : (
                    // Step 1 — ask for the email, then send.
                    <>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Enter your email and we&apos;ll send a one-tap login
                        link — no password needed.
                      </p>
                      <div className="group relative">
                        <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70 transition-colors group-focus-within:text-primary" />
                        <Input
                          type="email"
                          autoFocus
                          placeholder="you@example.com"
                          className="terminal pl-10"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                        />
                      </div>
                      <Button
                        type="button"
                        size="lg"
                        disabled={pending}
                        onClick={onMagicLink}
                        className="w-full gap-2"
                      >
                        {pending ? (
                          <>
                            <Radio className="h-4 w-4 animate-spin" />
                            Sending…
                          </>
                        ) : (
                          <>
                            <Mail className="h-4 w-4" />
                            Send magic link
                          </>
                        )}
                      </Button>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </form>

        <div className="mt-6 flex items-center justify-center gap-2 terminal text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-primary" />
          End-to-End Encrypted Connection
        </div>
      </div>
    </div>
  );
}

/* ───────────────────── Google icon ───────────────────── */

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 48 48" aria-hidden>
      <path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
      />
      <path
        fill="#FF3D00"
        d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
      />
    </svg>
  );
}

/* ───────────────────── Radar / pulse logo ───────────────────── */

function RadarLogo() {
  return (
    <div className="relative mb-4 h-16 w-16">
      {/* expanding sonar rings */}
      <span className="absolute inset-0 rounded-full border border-primary/40 animate-ring-expand" />
      <span className="absolute inset-0 rounded-full border border-primary/40 animate-ring-expand [animation-delay:1s]" />
      <span className="absolute inset-0 rounded-full border border-primary/40 animate-ring-expand [animation-delay:2s]" />
      {/* sweeping beam */}
      <span
        className="absolute inset-0 rounded-full animate-radar"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg, hsl(var(--guardian-cyan)/0.35) 50deg, transparent 70deg)",
        }}
      />
      {/* core */}
      <div className="absolute inset-2 flex items-center justify-center rounded-full border border-primary/50 bg-card shadow-[0_0_28px_-4px_hsl(var(--guardian-cyan)/0.7)]">
        <Activity className="h-6 w-6 text-primary" strokeWidth={2.2} />
      </div>
    </div>
  );
}

/* ───────────────────── Hero monitoring panel ───────────────────── */

/* ───────────────────── Condensed mobile hero ───────────────────── */

function MobileHero() {
  return (
    <div className="flex flex-col items-center text-center opacity-0 animate-fade-up lg:hidden">
      <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 terminal text-[9px] uppercase tracking-[0.3em] text-primary">
        <span className="pulse-dot" />
        Live Active Monitoring
      </div>

      <h2 className="font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
        Every dose,{" "}
        <span className="aurora-text">accounted&nbsp;for.</span>
      </h2>

      {/* Slim live ECG strip */}
      <div className="mt-4 h-12 w-full max-w-xs">
        <svg
          viewBox="0 0 600 120"
          preserveAspectRatio="none"
          className="h-full w-full"
          aria-hidden
        >
          <line
            x1="0"
            y1="60"
            x2="600"
            y2="60"
            stroke="hsl(var(--border))"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          <path
            className="ekg-path"
            d="M0,60 L120,60 L132,30 L146,92 L160,20 L174,60 L300,60 L312,42 L326,78 L340,60 L460,60 L474,34 L486,90 L500,22 L514,60 L600,60"
            fill="none"
            stroke="hsl(var(--guardian-cyan))"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </div>
  );
}

const BOOT_LINES = [
  "$ guardian --secure-boot",
  "› vitals telemetry ........ OK",
  "› dispenser link .......... OK",
  "› caregiver mesh .......... OK",
  "› awaiting credentials_",
];

function HeroPanel() {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (shown >= BOOT_LINES.length) return;
    const id = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 350 : 520);
    return () => clearTimeout(id);
  }, [shown]);

  return (
    <div className="relative hidden flex-col justify-between p-2 lg:flex opacity-0 animate-fade-up">
      <div>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 terminal text-[10px] uppercase tracking-[0.3em] text-primary">
          <span className="pulse-dot" />
          Live Active Monitoring
        </div>
        <h2 className="font-display text-4xl font-bold leading-[1.1] tracking-tight">
          Every dose,{" "}
          <span className="aurora-text">accounted&nbsp;for.</span>
        </h2>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
          Real-time adherence intelligence for the Smart Medicine Dispenser —
          continuous vitals, instant caregiver alerts, zero blind spots.
        </p>
      </div>

      {/* Live ECG trace */}
      <div className="relative my-7 h-28 w-full">
        <svg
          viewBox="0 0 600 120"
          preserveAspectRatio="none"
          className="h-full w-full"
          aria-hidden
        >
          <line
            x1="0"
            y1="60"
            x2="600"
            y2="60"
            stroke="hsl(var(--border))"
            strokeWidth="1"
            strokeDasharray="4 6"
          />
          <path
            className="ekg-path"
            d="M0,60 L90,60 L110,60 L120,30 L132,92 L146,20 L160,60 L250,60 L270,60 L282,42 L296,78 L310,60 L420,60 L438,60 L450,34 L462,90 L476,22 L490,60 L600,60"
            fill="none"
            stroke="hsl(var(--guardian-cyan))"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Telemetry tiles */}
      <div className="mb-7 grid grid-cols-3 gap-3">
        <Stat label="Uptime" value="99.98%" />
        <Stat label="Nodes" value="04 / 04" />
        <Stat label="Latency" value="38 ms" />
      </div>

      {/* Boot console */}
      <div className="surface hud-frame rounded-lg p-4">
        <div className="terminal space-y-1 text-[11px] leading-relaxed">
          {BOOT_LINES.slice(0, shown).map((line, i) => (
            <div
              key={i}
              className={
                i === BOOT_LINES.length - 1
                  ? "text-primary"
                  : line.includes("OK")
                    ? "text-muted-foreground"
                    : "text-foreground/80"
              }
            >
              {line}
              {i === shown - 1 && (
                <span className="ml-0.5 inline-block h-3 w-1.5 translate-y-0.5 bg-primary animate-blink" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface rounded-lg px-4 py-3">
      <div className="font-display text-xl font-bold text-primary glow-text">{value}</div>
      <div className="terminal mt-0.5 text-[9px] uppercase tracking-[0.25em] text-muted-foreground">
        {label}
      </div>
    </div>
  );
}

/* ───────────────────── Backdrop ───────────────────── */

function CommandDeckBackdrop() {
  return (
    <>
      {/* receding floor grid */}
      <div className="perspective-grid opacity-60 dark:opacity-100" />

      {/* drifting glow orbs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-32 top-0 h-96 w-96 rounded-full bg-[hsl(var(--guardian-cyan)/0.10)] blur-3xl animate-float-y" />
        <div className="absolute -right-24 bottom-0 h-[28rem] w-[28rem] rounded-full bg-[hsl(var(--guardian-glow)/0.07)] blur-3xl animate-float-y [animation-delay:2.5s]" />
      </div>

      {/* faint floating particles */}
      <div className="pointer-events-none absolute inset-0">
        {[
          [12, 22],
          [78, 16],
          [40, 70],
          [88, 60],
          [25, 84],
          [62, 38],
          [8, 54],
          [94, 30],
        ].map(([x, y], i) => (
          <span
            key={i}
            className="absolute h-1 w-1 rounded-full bg-primary/50 animate-float-y"
            style={{
              left: `${x}%`,
              top: `${y}%`,
              animationDelay: `${i * 0.7}s`,
              animationDuration: `${6 + (i % 4)}s`,
            }}
          />
        ))}
      </div>

      {/* vignette */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,hsl(var(--background))_100%)]" />
    </>
  );
}
