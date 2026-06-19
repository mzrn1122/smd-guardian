"use client";

import { useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  Activity,
  ScanFace,
  Lock,
  IdCard,
  Eye,
  EyeOff,
  ArrowLeft,
  HeartPulse,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  PasswordStrength,
  validatePassword,
} from "@/components/auth/password-strength";
import { EmailSentModal } from "@/components/auth/email-sent-modal";
import { FaceIdModal } from "@/components/auth/face-id-modal";

// Three.js renders client-only — dynamic import keeps SSR clean
const CareOrbCanvas = dynamic(
  () => import("@/components/three/care-orb").then((m) => m.CareOrbCanvas),
  { ssr: false },
);

type View = "main" | "email" | "signup";

export default function LoginPage() {
  const router = useRouter();

  // View navigation: "main" shows Face ID + Google + "Sign in with email" link.
  // "email" shows email/password sign-in form. "signup" shows the signup form.
  const [view, setView] = useState<View>("main");

  // Which actor is signing in. Caregiver uses the full view machine below;
  // Admin gets its own provisioned-only sign-in form.
  const [portal, setPortal] = useState<"caregiver" | "admin">("caregiver");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [pending, startTransition] = useTransition();
  const [googlePending, setGooglePending] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [faceIdOpen, setFaceIdOpen] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState("");

  const validation = useMemo(() => validatePassword(password), [password]);
  const canSubmitSignup = validation.allPassed && email.length > 0;

  // ─────────────────────────────────────────
  // Google OAuth
  // ─────────────────────────────────────────
  const handleGoogle = async () => {
    setGooglePending(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });
    if (error) {
      toast.error(error.message);
      setGooglePending(false);
    }
    // On success the browser is redirected away — no further code runs.
  };

  // ─────────────────────────────────────────
  // Email / password (signin & signup share this handler)
  // ─────────────────────────────────────────
  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const supabase = createClient();

      if (view === "email") {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) {
          toast.error(error.message);
          return;
        }
        // Route by the account's real role (admins still land in /admin).
        let dest = "/dashboard";
        if (data.user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role")
            .eq("id", data.user.id)
            .single();
          if (profile?.role === "admin") dest = "/admin";
        }
        toast.success("Session initialized");
        router.push(dest);
        router.refresh();
      } else if (view === "signup") {
        if (!validation.allPassed) {
          toast.error("Password doesn't meet all security requirements");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/dashboard`,
          },
        });
        if (error) {
          toast.error(error.message);
          return;
        }

        // Email already registered: Supabase returns success with no error and
        // an empty identities array, and sends NO email (anti-enumeration).
        if (data.user && data.user.identities?.length === 0) {
          toast.error("This email is already registered. Please sign in instead.");
          setView("email");
          setPassword("");
          return;
        }

        // Email confirmation is DISABLED on the project: signUp returns a live
        // session and the user is already authenticated — go straight in.
        if (data.session) {
          toast.success("Account created");
          setPassword("");
          router.push("/dashboard");
          router.refresh();
          return;
        }

        // Email confirmation is ENABLED: a verification link was sent.
        setSubmittedEmail(email);
        setEmailModalOpen(true);
        setPassword("");
      }
    });
  };

  const handleEmailModalClose = () => {
    setEmailModalOpen(false);
    setView("email");
  };

  // ─────────────────────────────────────────
  // Admin sign-in (strict: account must actually be an admin)
  // ─────────────────────────────────────────
  const handleAdminSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        toast.error(error.message);
        return;
      }

      let isAdmin = false;
      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .single();
        isAdmin = profile?.role === "admin";
      }

      if (!isAdmin) {
        await supabase.auth.signOut();
        toast.error("This account isn't an admin — use the Caregiver portal.");
        return;
      }

      toast.success("Fleet Control access granted");
      router.push("/admin");
      router.refresh();
    });
  };

  const selectPortal = (p: "caregiver" | "admin") => {
    setPortal(p);
    setView("main");
    setPassword("");
  };

  return (
    <main className="relative min-h-screen flex items-center justify-center px-4 py-12 overflow-hidden">
      {/* 3D Care Orb backdrop */}
      <div className="absolute inset-0 z-0">
        <CareOrbCanvas />
      </div>

      {/* Vignette to keep card readable */}
      <div className="absolute inset-0 z-[1] bg-gradient-to-b from-background/40 via-background/20 to-background/60 dark:from-background/60 dark:via-background/30 dark:to-background/80" />

      <div className="absolute top-6 right-6 z-20">
        <ThemeToggle />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="surface px-8 py-10 scan-frame">
          {/* Logo */}
          <div className="flex flex-col items-center mb-6">
            <div className="h-14 w-14 rounded-full bg-card border border-primary/40 flex items-center justify-center mb-4 shadow-[0_0_32px_-4px_hsl(var(--guardian-cyan)/0.6)]">
              <Activity className="h-6 w-6 text-primary" strokeWidth={2.2} />
            </div>
            <h1 className="font-display text-5xl font-bold tracking-tight text-primary">
              Guardian
            </h1>
            <p className="text-sm text-muted-foreground mt-2 tracking-wide italic">
              Absolute proof. Absolute peace.
            </p>
          </div>

          {/* Portal selector — Caregiver vs Admin */}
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
                  onClick={() => selectPortal(key)}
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

          {/* ─────────────── MAIN VIEW (caregiver) ─────────────── */}
          {portal === "caregiver" && view === "main" && (
            <div className="space-y-3 animate-fade-up">
              <Button
                type="button"
                size="lg"
                className="w-full font-display gap-2 text-base shadow-[0_0_24px_-4px_hsl(var(--guardian-cyan)/0.5)]"
                onClick={() => setFaceIdOpen(true)}
              >
                <ScanFace className="h-5 w-5" />
                Sign in with Face ID
              </Button>

              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full font-display gap-2"
                onClick={handleGoogle}
                disabled={googlePending}
              >
                <GoogleIcon className="h-4 w-4" />
                {googlePending ? "Redirecting…" : "Continue with Google"}
              </Button>

              <div className="flex items-center gap-3 my-4">
                <div className="flex-1 h-px bg-border" />
                <span className="text-[10px] terminal uppercase tracking-[0.22em] text-muted-foreground">
                  or
                </span>
                <div className="flex-1 h-px bg-border" />
              </div>

              <Button
                type="button"
                variant="ghost"
                size="lg"
                className="w-full font-display gap-2"
                onClick={() => setView("email")}
              >
                <Lock className="h-4 w-4" />
                Sign in with email
              </Button>

              <p className="text-[11px] terminal text-center text-muted-foreground mt-6">
                New here?{" "}
                <button
                  type="button"
                  onClick={() => setView("signup")}
                  className="text-primary hover:underline font-semibold"
                >
                  Create an account
                </button>
              </p>
            </div>
          )}

          {/* ─────────────── EMAIL SIGN-IN VIEW (caregiver) ─────────────── */}
          {portal === "caregiver" && view === "email" && (
            <form onSubmit={handleEmailSubmit} className="space-y-5 animate-fade-up">
              <button
                type="button"
                onClick={() => setView("main")}
                className="flex items-center gap-1 text-[11px] terminal uppercase tracking-wider text-muted-foreground hover:text-foreground -mb-2"
              >
                <ArrowLeft className="h-3 w-3" />
                Back
              </button>

              <div className="space-y-2">
                <Label htmlFor="email">Caregiver ID / Email</Label>
                <div className="relative">
                  <IdCard className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="caregiver@guardian.sdm"
                    className="pl-10 terminal"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label htmlFor="password">Password</Label>
                  <button
                    type="button"
                    className="text-[10px] uppercase tracking-wider text-primary hover:underline"
                  >
                    Forgot?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                  <Input
                    id="password"
                    type={showPwd ? "text" : "password"}
                    placeholder="••••••••"
                    className="pl-10 pr-10 terminal"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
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
                className="w-full font-display font-semibold text-base tracking-wide"
              >
                {pending ? "Initializing…" : "Initialize Session"}
              </Button>

              <p className="text-[11px] terminal text-center text-muted-foreground">
                New here?{" "}
                <button
                  type="button"
                  onClick={() => setView("signup")}
                  className="text-primary hover:underline font-semibold"
                >
                  Create an account
                </button>
              </p>
            </form>
          )}

          {/* ─────────────── SIGN-UP VIEW (caregiver) ─────────────── */}
          {portal === "caregiver" && view === "signup" && (
            <form onSubmit={handleEmailSubmit} className="space-y-5 animate-fade-up">
              <button
                type="button"
                onClick={() => setView("main")}
                className="flex items-center gap-1 text-[11px] terminal uppercase tracking-wider text-muted-foreground hover:text-foreground -mb-2"
              >
                <ArrowLeft className="h-3 w-3" />
                Back
              </button>

              <div className="space-y-2">
                <Label htmlFor="signup-email">Caregiver ID / Email</Label>
                <div className="relative">
                  <IdCard className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                  <Input
                    id="signup-email"
                    type="email"
                    placeholder="caregiver@guardian.sdm"
                    className="pl-10 terminal"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="signup-password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                  <Input
                    id="signup-password"
                    type={showPwd ? "text" : "password"}
                    placeholder="Create a strong password"
                    className="pl-10 pr-10 terminal"
                    required
                    minLength={12}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="new-password"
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

                {password.length > 0 && <PasswordStrength password={password} />}
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={pending || !canSubmitSignup}
                className="w-full font-display font-semibold text-base tracking-wide"
              >
                {pending ? "Creating account…" : "Sign Up"}
              </Button>

              <div className="p-3 rounded-md border border-dashed border-border bg-muted/30">
                <p className="text-[11px] terminal text-center text-muted-foreground leading-relaxed">
                  By signing up, you consent to biometric data processing under PDPA Section 40.
                </p>
              </div>

              <p className="text-[11px] terminal text-center text-muted-foreground">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => setView("email")}
                  className="text-primary hover:underline font-semibold"
                >
                  Sign in
                </button>
              </p>
            </form>
          )}

          {/* ─────────────── ADMIN SIGN-IN ─────────────── */}
          {portal === "admin" && (
            <form onSubmit={handleAdminSubmit} className="space-y-5 animate-fade-up">
              <div className="rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2.5 text-center">
                <p className="terminal text-[10px] uppercase tracking-[0.18em] text-amber-500/90">
                  Fleet Control · accounts are provisioned by the system
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="admin-email">Admin ID / Email</Label>
                <div className="relative">
                  <IdCard className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                  <Input
                    id="admin-email"
                    type="email"
                    placeholder="admin@guardian.sdm"
                    className="pl-10 terminal"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="admin-password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                  <Input
                    id="admin-password"
                    type={showPwd ? "text" : "password"}
                    placeholder="••••••••"
                    className="pl-10 pr-10 terminal"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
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
                className="w-full font-display font-semibold text-base tracking-wide"
              >
                {pending ? "Authenticating…" : "Access Fleet Control"}
              </Button>
            </form>
          )}
        </div>

        <p className="text-[10px] terminal text-center text-muted-foreground mt-4 tracking-widest">
          ● END-TO-END ENCRYPTED CONNECTION
        </p>
      </div>

      {/* Modals */}
      <EmailSentModal
        open={emailModalOpen}
        email={submittedEmail}
        onClose={handleEmailModalClose}
      />
      <FaceIdModal
        open={faceIdOpen}
        mode="login"
        onClose={() => setFaceIdOpen(false)}
        onSuccess={() => {
          router.push("/dashboard");
          router.refresh();
        }}
      />
    </main>
  );
}

// ─────────────────────────────────────────
// Inline Google "G" logo — keeps brand colors without adding a dep
// ─────────────────────────────────────────
function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M47.5 24.55c0-1.62-.15-3.18-.42-4.68H24v8.86h13.18c-.57 3.06-2.3 5.65-4.9 7.38v6.13h7.93c4.64-4.28 7.31-10.58 7.31-17.69z"
        fill="#4285F4"
      />
      <path
        d="M24 48c6.62 0 12.18-2.2 16.24-5.95l-7.93-6.13c-2.2 1.48-5 2.36-8.3 2.36-6.4 0-11.83-4.32-13.77-10.13H1.99v6.34C6.03 42.39 14.4 48 24 48z"
        fill="#34A853"
      />
      <path
        d="M10.23 28.15A14.39 14.39 0 0 1 9.5 24c0-1.44.26-2.84.72-4.15v-6.34H1.99A23.96 23.96 0 0 0 0 24c0 3.87.93 7.53 2.6 10.74l7.63-6.59z"
        fill="#FBBC05"
      />
      <path
        d="M24 9.5c3.61 0 6.85 1.24 9.4 3.67l7.04-7.04C36.18 2.18 30.62 0 24 0 14.4 0 6.03 5.61 1.99 13.85l7.63 6.59C11.55 14.62 16.99 9.5 24 9.5z"
        fill="#EA4335"
      />
    </svg>
  );
}
