"use client";

import { useState, useTransition } from "react";
import {
  User, Heart, Cpu,
  Save, Loader2, MapPin, Phone,
  Briefcase, Building2, Users, Calendar,
  Ruler, Weight, Activity, Wifi, WifiOff,
  ChevronRight, ArrowLeft, HelpCircle, LogOut,
  Mail, MessageSquare, QrCode, Smartphone, CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { STATES, KLINIK_KESIHATAN } from "@/lib/klinik-kesihatan";

type View = "menu" | "profile" | "patient" | "pair" | "support";

const SECTIONS: {
  key: View;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "profile", label: "Caregiver Information", desc: "Your name, contact details and addresses", icon: User },
  { key: "patient", label: "Patient Details", desc: "The person under your care", icon: Heart },
  { key: "pair", label: "Pair Dispenser", desc: "Link your Guardian dispenser by QR code", icon: QrCode },
];

const RELATIONSHIPS = [
  "Son", "Daughter", "Spouse", "Parent", "Sibling",
  "Nurse", "Caretaker", "Other",
];

const CONDITIONS = [
  "Diabetes", "Hypertension", "Heart Disease", "Asthma / COPD",
  "Stroke Recovery", "Kidney Disease", "Cancer",
  "Alzheimer's / Dementia", "Arthritis", "Other",
];

/* eslint-disable @typescript-eslint/no-explicit-any */
export function SettingsTabs({
  profile,
  patient,
  device,
  email,
}: {
  profile: any;
  patient: any;
  device: any;
  email: string;
}) {
  const [view, setView] = useState<View>("menu");
  const [signingOut, setSigningOut] = useState(false);
  const router = useRouter();

  const caregiverName: string = profile?.full_name || "Caregiver";
  const initials = caregiverName
    .split(" ")
    .map((w: string) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function signOut() {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const current = SECTIONS.find((s) => s.key === view);
  const detailTitle =
    view === "support" ? "Support" : current?.label ?? "";

  // ── Drill-in detail view ──
  if (view !== "menu") {
    return (
      <div className="animate-fade-up">
        <button
          onClick={() => setView("menu")}
          className="group mb-5 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-primary"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border transition-colors group-hover:border-primary/40 group-hover:bg-primary/5">
            <ArrowLeft className="h-4 w-4" />
          </span>
          <span className="terminal text-xs uppercase tracking-[0.18em]">
            Settings
          </span>
          <ChevronRight className="h-3.5 w-3.5 opacity-50" />
          <span className="font-medium text-foreground normal-case tracking-normal">
            {detailTitle}
          </span>
        </button>

        {view === "profile" && (
          <ProfileTab profile={profile} email={email} onSaved={() => router.refresh()} />
        )}
        {view === "patient" && (
          <PatientTab patient={patient} onSaved={() => router.refresh()} />
        )}
        {view === "pair" && <PairDispenserTab device={device} />}
        {view === "support" && <SupportView />}
      </div>
    );
  }

  // ── Account menu (default) ──
  return (
    <div className="max-w-2xl space-y-4 animate-fade-up">
      {/* Profile header */}
      <Card className="hud-frame relative overflow-hidden">
        <div className="pointer-events-none absolute -top-12 -right-12 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
        <CardContent className="relative flex items-center gap-4 p-5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-primary/15 ring-2 ring-primary/30 text-primary font-display text-xl font-bold glow-text">
            {initials || <User className="h-7 w-7" />}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold truncate">
              {caregiverName}
            </h2>
            <p className="terminal text-xs text-muted-foreground truncate">
              {email}
            </p>
            <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
              <Activity className="h-3 w-3" />
              Caregiver
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Account sections */}
      <div>
        <p className="terminal mb-2 px-1 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Account
        </p>
        <Card className="hud-frame divide-y divide-border overflow-hidden p-0">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.key}
                onClick={() => setView(s.key)}
                className="group flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-primary/[0.04]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform duration-200 group-hover:scale-105">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-sm">{s.label}</span>
                  <span className="block text-xs text-muted-foreground truncate">
                    {s.desc}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
              </button>
            );
          })}
        </Card>
      </div>

      {/* Help & session */}
      <div>
        <p className="terminal mb-2 px-1 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Support
        </p>
        <Card className="hud-frame divide-y divide-border overflow-hidden p-0">
          <button
            onClick={() => setView("support")}
            className="group flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-primary/[0.04]"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <HelpCircle className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-sm">Support</span>
              <span className="block text-xs text-muted-foreground truncate">
                Get help, contact us, report an issue
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
          </button>
          <button
            onClick={signOut}
            disabled={signingOut}
            className="group flex w-full items-center gap-4 p-4 text-left transition-colors hover:bg-destructive/[0.06] disabled:opacity-60"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              {signingOut ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <LogOut className="h-5 w-5" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-sm text-destructive">
                Sign Out
              </span>
              <span className="block text-xs text-muted-foreground truncate">
                End this session on this device
              </span>
            </span>
          </button>
        </Card>
      </div>
    </div>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SUPPORT VIEW
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function SupportView() {
  return (
    <Card className="hud-frame">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 normal-case tracking-normal font-display text-base">
          <HelpCircle className="h-4 w-4 text-primary" /> Support
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Need a hand with Guardian? Reach out and we&apos;ll get back to you as
          soon as we can.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <a
            href="mailto:support@guardian.health?subject=Guardian%20Support"
            className="group flex items-center gap-3 rounded-lg border border-border p-4 transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Mail className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-medium">Email us</span>
              <span className="block text-xs text-muted-foreground">
                support@guardian.health
              </span>
            </span>
          </a>
          <div className="flex items-center gap-3 rounded-lg border border-border p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <MessageSquare className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-medium">Response time</span>
              <span className="block text-xs text-muted-foreground">
                Usually within 24 hours
              </span>
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-dashed border-border p-4">
          <p className="terminal text-[10px] uppercase tracking-[0.22em] text-muted-foreground mb-1">
            Reporting a device issue?
          </p>
          <p className="text-xs text-muted-foreground">
            Include your device ID (see Settings → Pair Dispenser) and a short
            description of what happened so we can diagnose it faster.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROFILE TAB
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function ProfileTab({ profile, email, onSaved }: { profile: any; email: string; onSaved: () => void }) {
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(profile?.full_name ?? "");
  const [gender, setGender] = useState(profile?.gender ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [relationship, setRelationship] = useState(profile?.relationship ?? "");
  const [occupation, setOccupation] = useState(profile?.occupation ?? "");
  const [homeAddress, setHomeAddress] = useState(profile?.home_address ?? "");
  const [companyAddress, setCompanyAddress] = useState(profile?.company_address ?? "");

  function handleSave() {
    startTransition(async () => {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: name,
          gender: gender || null,
          phone: phone || null,
          relationship: relationship || null,
          occupation: occupation || null,
          home_address: homeAddress || null,
          company_address: companyAddress || null,
        })
        .eq("id", profile.id);

      if (error) { toast.error(error.message); return; }
      toast.success("Profile updated");
      onSaved();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 normal-case tracking-normal font-display text-base">
          <User className="h-4 w-4 text-primary" /> Caregiver Profile
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input value={email} disabled className="opacity-60" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-name">Full Name</Label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
              <Input id="s-name" className="pl-10" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-gender">Gender</Label>
            <select id="s-gender" className="flex h-11 w-full rounded-lg border border-input bg-background/40 px-3 py-2 text-sm" value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="">Select</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
              <option value="prefer_not">Prefer not to say</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-rel">Relationship</Label>
            <div className="relative">
              <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
              <select id="s-rel" className="flex h-11 w-full rounded-lg border border-input bg-background/40 pl-10 pr-3 py-2 text-sm" value={relationship} onChange={(e) => setRelationship(e.target.value)}>
                <option value="">Select</option>
                {RELATIONSHIPS.map((r) => <option key={r} value={r.toLowerCase()}>{r}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-phone">Phone</Label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
              <Input id="s-phone" className="pl-10" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="s-occ">Occupation</Label>
            <div className="relative">
              <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
              <Input id="s-occ" className="pl-10" value={occupation} onChange={(e) => setOccupation(e.target.value)} />
            </div>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-home">Home Address</Label>
          <div className="relative">
            <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground/70" />
            <textarea id="s-home" rows={2} className="flex w-full rounded-lg border border-input bg-background/40 pl-10 pr-3 py-2.5 text-sm resize-none" value={homeAddress} onChange={(e) => setHomeAddress(e.target.value)} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="s-company">Company Address</Label>
          <div className="relative">
            <Building2 className="absolute left-3 top-3 h-4 w-4 text-muted-foreground/70" />
            <textarea id="s-company" rows={2} className="flex w-full rounded-lg border border-input bg-background/40 pl-10 pr-3 py-2.5 text-sm resize-none" value={companyAddress} onChange={(e) => setCompanyAddress(e.target.value)} />
          </div>
        </div>
        <Button onClick={handleSave} disabled={pending} className="gap-2">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Changes
        </Button>
      </CardContent>
    </Card>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PATIENT TAB
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function PatientTab({ patient, onSaved }: { patient: any; onSaved: () => void }) {
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(patient?.full_name ?? "");
  const [dob, setDob] = useState(patient?.date_of_birth ?? "");
  const [gender, setGender] = useState(patient?.biological_sex ?? "");
  const [height, setHeight] = useState(patient?.height_cm?.toString() ?? "");
  const [weight, setWeight] = useState(patient?.weight_kg?.toString() ?? "");
  const [address, setAddress] = useState(patient?.address ?? "");
  const [state, setState] = useState(patient?.state ?? "");
  const [condition, setCondition] = useState(patient?.primary_condition ?? "");
  const [klinik, setKlinik] = useState(patient?.klinik_kesihatan ?? "");

  const filteredKliniks = state
    ? KLINIK_KESIHATAN.filter((k) => k.state === state)
    : KLINIK_KESIHATAN;

  function handleSave() {
    startTransition(async () => {
      const supabase = createClient();
      const { error } = await supabase
        .from("patients")
        .update({
          full_name: name,
          date_of_birth: dob,
          biological_sex: gender || null,
          height_cm: height ? Number(height) : null,
          weight_kg: weight ? Number(weight) : null,
          address: address || null,
          state: state || null,
          primary_condition: condition || null,
          klinik_kesihatan: klinik || null,
        })
        .eq("id", patient.id);

      if (error) { toast.error(error.message); return; }
      toast.success("Patient info updated");
      onSaved();
    });
  }

  if (!patient) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-muted-foreground">
          No patient registered. Complete the onboarding first.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 normal-case tracking-normal font-display text-base">
          <Heart className="h-4 w-4 text-primary" /> Patient Details
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="p-name">Full Name (as in IC)</Label>
            <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-dob">Date of Birth</Label>
            <div className="relative">
              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
              <Input id="p-dob" type="date" className="pl-10" value={dob} onChange={(e) => setDob(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-gender">Gender</Label>
            <select id="p-gender" className="flex h-11 w-full rounded-lg border border-input bg-background/40 px-3 py-2 text-sm" value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="">Select</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-condition">Medical Condition</Label>
            <div className="relative">
              <Activity className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
              <select id="p-condition" className="flex h-11 w-full rounded-lg border border-input bg-background/40 pl-10 pr-3 py-2 text-sm" value={condition} onChange={(e) => setCondition(e.target.value)}>
                <option value="">Select</option>
                {CONDITIONS.map((c) => <option key={c} value={c.toLowerCase()}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-height">Height (cm)</Label>
            <div className="relative">
              <Ruler className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
              <Input id="p-height" type="number" className="pl-10" value={height} onChange={(e) => setHeight(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-weight">Weight (kg)</Label>
            <div className="relative">
              <Weight className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
              <Input id="p-weight" type="number" className="pl-10" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </div>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="p-address">Address</Label>
          <div className="relative">
            <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground/70" />
            <textarea id="p-address" rows={2} className="flex w-full rounded-lg border border-input bg-background/40 pl-10 pr-3 py-2.5 text-sm resize-none" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="p-state">State</Label>
            <select id="p-state" className="flex h-11 w-full rounded-lg border border-input bg-background/40 px-3 py-2 text-sm" value={state} onChange={(e) => setState(e.target.value)}>
              <option value="">Select state</option>
              {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="p-klinik">Klinik Kesihatan</Label>
            <select id="p-klinik" className="flex h-11 w-full rounded-lg border border-input bg-background/40 px-3 py-2 text-sm" value={klinik} onChange={(e) => setKlinik(e.target.value)}>
              <option value="">Select klinik</option>
              {filteredKliniks.map((k) => <option key={k.name} value={k.name}>{k.name} — {k.district}</option>)}
            </select>
          </div>
        </div>
        <Button onClick={handleSave} disabled={pending} className="gap-2">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Changes
        </Button>
      </CardContent>
    </Card>
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PAIR DISPENSER TAB  (simulated QR pairing)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function PairDispenserTab({ device }: { device: any }) {
  const [phase, setPhase] = useState<"idle" | "scanning" | "paired">(
    device ? "paired" : "idle",
  );
  const isOnline = device?.status === "online";
  const lastHeartbeat = device?.last_heartbeat
    ? new Date(device.last_heartbeat).toLocaleString("en-MY")
    : "Never";

  function simulateScan() {
    setPhase("scanning");
    // Simulation only — mimic the handshake the phone would do with the unit.
    setTimeout(() => {
      setPhase("paired");
      toast.success("Dispenser paired");
    }, 2600);
  }

  return (
    <div className="space-y-6">
      {/* Paired status (shows the real device if one is already linked) */}
      {device && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 normal-case tracking-normal font-display text-base">
              <Cpu className="h-4 w-4 text-primary" /> Paired Dispenser
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3 p-4 rounded-lg border border-border bg-muted/30">
              <div className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${isOnline ? "bg-emerald-500/10" : "bg-red-500/10"}`}>
                {isOnline ? <Wifi className="h-5 w-5 text-emerald-500" /> : <WifiOff className="h-5 w-5 text-red-500" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">{device.device_id}</p>
                <p className="terminal text-xs text-muted-foreground">
                  {isOnline ? "Online" : "Offline"} • Last seen: {lastHeartbeat}
                </p>
              </div>
              <span className={`text-[10px] uppercase tracking-wider px-2.5 py-1 rounded border font-semibold ${
                isOnline
                  ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/30"
                  : "bg-red-500/10 text-red-500 border-red-500/30"
              }`}>
                {device.status}
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* QR pairing flow */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 normal-case tracking-normal font-display text-base">
            <QrCode className="h-4 w-4 text-primary" />
            {device ? "Pair a New Dispenser" : "Pair Your Dispenser"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm text-muted-foreground">
            Open the Guardian app on the dispenser and point your phone at the
            QR code on its screen to link the two devices.
          </p>

          <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] p-6">
            {phase === "paired" ? (
              <>
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10">
                  <CheckCircle2 className="h-10 w-10 text-emerald-500" />
                </div>
                <p className="text-sm font-medium">Dispenser linked to your account</p>
              </>
            ) : (
              <>
                <div className="relative h-44 w-44 overflow-hidden rounded-xl border border-border bg-white p-3">
                  <FauxQr />
                  {phase === "scanning" && (
                    <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-primary to-transparent animate-scan-line shadow-[0_0_12px_hsl(var(--guardian-cyan))]" />
                  )}
                </div>
                <p className="terminal flex items-center gap-2 text-xs text-muted-foreground">
                  <Smartphone className="h-3.5 w-3.5" />
                  {phase === "scanning" ? "Scanning…" : "Pairing code: GRD-7F3K"}
                </p>
              </>
            )}

            <Button onClick={simulateScan} disabled={phase === "scanning"} className="gap-2">
              {phase === "scanning" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <QrCode className="h-4 w-4" />
              )}
              {phase === "paired" ? "Pair Another" : phase === "scanning" ? "Pairing…" : "Scan to Pair"}
            </Button>
          </div>

          <p className="terminal text-[10px] text-muted-foreground/70">
            Demonstration flow — pairing is simulated for this build.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

/** A decorative QR-style block (deterministic) — purely for the pairing demo. */
function FauxQr() {
  const cells = Array.from({ length: 121 }, (_, i) => {
    const r = Math.floor(i / 11);
    const c = i % 11;
    const finder =
      (r < 3 && c < 3) || (r < 3 && c > 7) || (r > 7 && c < 3); // corner eyes
    const on = finder || (r * 7 + c * 13 + r * c) % 3 === 0;
    return on;
  });
  return (
    <div className="grid h-full w-full grid-cols-11 gap-px">
      {cells.map((on, i) => (
        <div key={i} className={on ? "bg-black" : "bg-transparent"} />
      ))}
    </div>
  );
}
