"use client";

import { Fragment, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  User, Heart, ChevronRight, ChevronLeft, Check,
  Phone, Briefcase, Building2, Users,
  Ruler, Weight, Activity, Loader2,
  AlertCircle, CheckCircle2, ClipboardCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { STATES, KLINIK_KESIHATAN } from "@/lib/klinik-kesihatan";
import { LocationPicker } from "./location-picker";
import { AddressAutocomplete } from "./address-autocomplete";
import { DobPicker } from "./dob-picker";

type Step = 1 | 2 | 3;

const STEPS = [
  { n: 1 as Step, label: "About You", Icon: User },
  { n: 2 as Step, label: "Patient", Icon: Heart },
  { n: 3 as Step, label: "Clinic", Icon: Building2 },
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

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "—");

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [pending, startTransition] = useTransition();

  // Track which fields the user has interacted with, so we only show errors
  // after they've touched a field (or pressed Next).
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const mark = (k: string) => setTouched((t) => ({ ...t, [k]: true }));
  const markAll = (keys: string[]) =>
    setTouched((t) => ({ ...t, ...Object.fromEntries(keys.map((k) => [k, true])) }));

  // ── Caregiver fields ──
  const [cgName, setCgName] = useState("");
  const [cgGender, setCgGender] = useState("");
  const [cgRelationship, setCgRelationship] = useState("");
  const [cgPhone, setCgPhone] = useState("");
  const [cgEmail, setCgEmail] = useState("");
  const [cgOccupation, setCgOccupation] = useState("");
  const [cgHomeAddress, setCgHomeAddress] = useState("");
  const [cgCompanyAddress, setCgCompanyAddress] = useState("");

  // ── Patient fields ──
  const [ptName, setPtName] = useState("");
  const [ptDob, setPtDob] = useState("");
  const [ptGender, setPtGender] = useState("");
  const [ptHeight, setPtHeight] = useState("");
  const [ptWeight, setPtWeight] = useState("");
  const [ptAddress, setPtAddress] = useState("");
  const [ptState, setPtState] = useState("");
  const [ptCondition, setPtCondition] = useState("");
  const [ptKlinik, setPtKlinik] = useState("");
  const [klinikSearch, setKlinikSearch] = useState("");
  const [showKlinikDropdown, setShowKlinikDropdown] = useState(false);
  const [ptCoords, setPtCoords] = useState<{ lat: number; lng: number } | null>(null);

  function handleLocationDetected(d: {
    address: string;
    state: string;
    lat: number;
    lng: number;
  }) {
    if (d.address) setPtAddress(d.address);
    const st = d.state
      ? STATES.find(
          (s) =>
            s.toLowerCase() === d.state.toLowerCase() ||
            s.toLowerCase().includes(d.state.toLowerCase()) ||
            d.state.toLowerCase().includes(s.toLowerCase()),
        )
      : undefined;
    if (st) setPtState(st);
    setPtCoords({ lat: d.lat, lng: d.lng });
  }

  // ── Inline validation ──
  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    const phone = cgPhone.replace(/\D/g, "");
    if (!cgName.trim()) e.cgName = "Full name is required";
    else if (cgName.trim().length < 3) e.cgName = "That looks too short";
    if (!cgGender) e.cgGender = "Select a gender";
    if (!cgRelationship) e.cgRelationship = "Select a relationship";
    if (!cgPhone.trim()) e.cgPhone = "Phone number is required";
    else if (!/^0\d{9,10}$/.test(phone)) e.cgPhone = "Use a valid format, e.g. 012-3456789";

    if (!ptName.trim()) e.ptName = "Full name is required";
    if (!ptDob) e.ptDob = "Select the date of birth";
    if (!ptGender) e.ptGender = "Select a gender";
    if (!ptCondition) e.ptCondition = "Select a condition";
    if (!ptAddress.trim()) e.ptAddress = "Address is required";
    if (!ptState) e.ptState = "Select a state";
    return e;
  }, [cgName, cgGender, cgRelationship, cgPhone, ptName, ptDob, ptGender, ptCondition, ptAddress, ptState]);

  const errAt = (k: string) => (touched[k] ? errors[k] : undefined);
  const validAt = (k: string, val: string) => touched[k] && !errors[k] && !!val;
  const borderCls = (k: string) => (errAt(k) ? "border-destructive" : "border-input");

  const STEP1_KEYS = ["cgName", "cgGender", "cgRelationship", "cgPhone"];
  const STEP2_KEYS = ["ptName", "ptDob", "ptGender", "ptCondition", "ptAddress", "ptState"];
  const step1Valid = STEP1_KEYS.every((k) => !errors[k]);
  const step2Valid = STEP2_KEYS.every((k) => !errors[k]);

  function goNext(target: Step, keys: string[], valid: boolean) {
    if (!valid) {
      markAll(keys); // reveal every error in this step
      toast.error("Please fix the highlighted fields");
      return;
    }
    setStep(target);
  }

  const patientAge = useMemo(() => {
    if (!ptDob) return null;
    const dob = new Date(ptDob);
    const now = new Date();
    let a = now.getFullYear() - dob.getFullYear();
    const m = now.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) a--;
    return a;
  }, [ptDob]);

  // Auto-filter klinik based on state
  const filteredKliniks = useMemo(() => {
    const byState = ptState
      ? KLINIK_KESIHATAN.filter((k) => k.state === ptState)
      : KLINIK_KESIHATAN;
    if (!klinikSearch) return byState.slice(0, 10);
    const q = klinikSearch.toLowerCase();
    return byState.filter((k) => k.name.toLowerCase().includes(q)).slice(0, 10);
  }, [ptState, klinikSearch]);

  async function handleSubmit() {
    startTransition(async () => {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { toast.error("Session expired"); return; }

        // Update caregiver profile. The row already exists (created by the
        // handle_new_user trigger on signup / the OAuth callback), so we UPDATE
        // rather than upsert — `profiles` has no INSERT RLS policy, and an
        // upsert runs as INSERT...ON CONFLICT which RLS would reject.
        const { error: profileErr } = await supabase
          .from("profiles")
          .update({
            full_name: cgName,
            gender: cgGender,
            phone: cgPhone,
            relationship: cgRelationship,
            occupation: cgOccupation || null,
            home_address: cgHomeAddress || null,
            company_address: cgCompanyAddress || null,
            onboarding_complete: true,
          })
          .eq("id", user.id);

        if (profileErr) { toast.error("Failed to save profile: " + profileErr.message); return; }

        // Create patient
        const { error: patientErr } = await supabase
          .from("patients")
          .insert({
            caregiver_id: user.id,
            full_name: ptName,
            date_of_birth: ptDob,
            biological_sex: ptGender,
            height_cm: ptHeight ? Number(ptHeight) : null,
            weight_kg: ptWeight ? Number(ptWeight) : null,
            address: ptAddress,
            state: ptState,
            primary_condition: ptCondition,
            klinik_kesihatan: ptKlinik || null,
            guardian_name: cgName,
            guardian_relationship: cgRelationship,
            guardian_phone: cgPhone,
          });

        if (patientErr) { toast.error("Failed to save patient: " + patientErr.message); return; }

        toast.success("Setup complete — welcome to Guardian!");
        router.push("/dashboard");
        router.refresh();
      } catch {
        toast.error("Something went wrong");
      }
    });
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-2xl">
        {/* ─── Labelled progress stepper ─── */}
        <div className="mb-10 flex items-center px-2">
          {STEPS.map(({ n, label, Icon }, i) => {
            const done = n < step;
            const active = n === step;
            return (
              <Fragment key={n}>
                <div className="flex flex-col items-center gap-2">
                  <div
                    className={`h-10 w-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                      done
                        ? "bg-primary border-primary text-primary-foreground"
                        : active
                        ? "bg-primary border-primary text-primary-foreground scale-110 shadow-[0_0_22px_-2px_hsl(var(--guardian-cyan)/0.7)]"
                        : "bg-background border-muted text-muted-foreground"
                    }`}
                  >
                    {done ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                  </div>
                  <span
                    className={`text-[11px] font-medium transition-colors ${
                      active || done ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {label}
                  </span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className="relative mx-2 mb-6 h-0.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`absolute inset-0 origin-left rounded-full bg-primary transition-transform duration-500 ${
                        n < step ? "scale-x-100" : "scale-x-0"
                      }`}
                    />
                  </div>
                )}
              </Fragment>
            );
          })}
        </div>

        <div className="surface px-8 py-10 scan-frame">
          {/* ─── STEP 1: CAREGIVER ─── */}
          {step === 1 && (
            <div key="step1" className="animate-fade-up space-y-6">
              <div className="text-center mb-2">
                <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                  <User className="h-7 w-7 text-primary" />
                </div>
                <h2 className="font-display text-2xl font-bold">About You</h2>
                <p className="text-sm text-muted-foreground mt-1">Caregiver information</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="cg-name">Full Name (as in IC) *</Label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                    <Input id="cg-name" className={`pl-10 pr-9 ${borderCls("cgName")}`} placeholder="Ahmad bin Ali" value={cgName} onChange={(e) => setCgName(e.target.value)} onBlur={() => mark("cgName")} />
                    {validAt("cgName", cgName) && <CheckCircle2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-500" />}
                  </div>
                  <FieldError msg={errAt("cgName")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cg-gender">Gender *</Label>
                  <select id="cg-gender" className={`flex h-11 w-full rounded-lg border bg-background/40 px-3 py-2 text-sm ${borderCls("cgGender")}`} value={cgGender} onChange={(e) => setCgGender(e.target.value)} onBlur={() => mark("cgGender")}>
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                    <option value="prefer_not">Prefer not to say</option>
                  </select>
                  <FieldError msg={errAt("cgGender")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cg-relationship">Relationship to Patient *</Label>
                  <div className="relative">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                    <select id="cg-relationship" className={`flex h-11 w-full rounded-lg border bg-background/40 pl-10 pr-3 py-2 text-sm ${borderCls("cgRelationship")}`} value={cgRelationship} onChange={(e) => setCgRelationship(e.target.value)} onBlur={() => mark("cgRelationship")}>
                      <option value="">Select relationship</option>
                      {RELATIONSHIPS.map((r) => <option key={r} value={r.toLowerCase()}>{r}</option>)}
                    </select>
                  </div>
                  <FieldError msg={errAt("cgRelationship")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cg-phone">Phone Number *</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                    <Input id="cg-phone" className={`pl-10 pr-9 ${borderCls("cgPhone")}`} placeholder="012-3456789" value={cgPhone} onChange={(e) => setCgPhone(e.target.value)} onBlur={() => mark("cgPhone")} />
                    {validAt("cgPhone", cgPhone) && <CheckCircle2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-500" />}
                  </div>
                  <FieldError msg={errAt("cgPhone")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cg-occupation">Occupation</Label>
                  <div className="relative">
                    <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                    <Input id="cg-occupation" className="pl-10" placeholder="e.g. Teacher" value={cgOccupation} onChange={(e) => setCgOccupation(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cg-email">Email</Label>
                  <Input id="cg-email" type="email" placeholder="you@email.com" value={cgEmail} onChange={(e) => setCgEmail(e.target.value)} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cg-home">Home Address</Label>
                <AddressAutocomplete
                  value={cgHomeAddress}
                  onTextChange={setCgHomeAddress}
                  onSelect={(d) => setCgHomeAddress(d.address)}
                  placeholder="Search your home address…"
                />
                <p className="text-[11px] text-muted-foreground">
                  Type a few words and pick from the suggestions, or write it out manually.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cg-company">Company Address</Label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-3 h-4 w-4 text-muted-foreground/70" />
                  <textarea id="cg-company" rows={2} className="flex w-full rounded-lg border border-input bg-background/40 pl-10 pr-3 py-2.5 text-sm resize-none" placeholder="Company / workplace address" value={cgCompanyAddress} onChange={(e) => setCgCompanyAddress(e.target.value)} />
                </div>
              </div>

              <Button size="lg" className="w-full font-display gap-2" onClick={() => goNext(2, STEP1_KEYS, step1Valid)}>
                Next: Patient Info <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}

          {/* ─── STEP 2: PATIENT ─── */}
          {step === 2 && (
            <div key="step2" className="animate-fade-up space-y-6">
              <div className="text-center mb-2">
                <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                  <Heart className="h-7 w-7 text-primary" />
                </div>
                <h2 className="font-display text-2xl font-bold">Patient Details</h2>
                <p className="text-sm text-muted-foreground mt-1">Person you are caring for</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="pt-name">Full Name (as in IC) *</Label>
                  <Input id="pt-name" className={borderCls("ptName")} placeholder="Fatimah binti Hassan" value={ptName} onChange={(e) => setPtName(e.target.value)} onBlur={() => mark("ptName")} />
                  <FieldError msg={errAt("ptName")} />
                </div>
                <div className="space-y-1.5">
                  <Label>Date of Birth *</Label>
                  <DobPicker value={ptDob} onChange={(v) => { setPtDob(v); mark("ptDob"); }} />
                  <FieldError msg={errAt("ptDob")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pt-gender">Gender *</Label>
                  <select id="pt-gender" className={`flex h-11 w-full rounded-lg border bg-background/40 px-3 py-2 text-sm ${borderCls("ptGender")}`} value={ptGender} onChange={(e) => setPtGender(e.target.value)} onBlur={() => mark("ptGender")}>
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                    <option value="prefer_not">Prefer not to say</option>
                  </select>
                  <FieldError msg={errAt("ptGender")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pt-condition">Medical Condition *</Label>
                  <div className="relative">
                    <Activity className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                    <select id="pt-condition" className={`flex h-11 w-full rounded-lg border bg-background/40 pl-10 pr-3 py-2 text-sm ${borderCls("ptCondition")}`} value={ptCondition} onChange={(e) => setPtCondition(e.target.value)} onBlur={() => mark("ptCondition")}>
                      <option value="">Select condition</option>
                      {CONDITIONS.map((c) => <option key={c} value={c.toLowerCase()}>{c}</option>)}
                    </select>
                  </div>
                  <FieldError msg={errAt("ptCondition")} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pt-height">Height (cm)</Label>
                  <div className="relative">
                    <Ruler className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                    <Input id="pt-height" type="number" className="pl-10" placeholder="165" value={ptHeight} onChange={(e) => setPtHeight(e.target.value)} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pt-weight">Weight (kg)</Label>
                  <div className="relative">
                    <Weight className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                    <Input id="pt-weight" type="number" className="pl-10" placeholder="60" value={ptWeight} onChange={(e) => setPtWeight(e.target.value)} />
                  </div>
                </div>
              </div>

              <LocationPicker
                coords={ptCoords}
                onLocationDetected={handleLocationDetected}
                onKlinikSelected={setPtKlinik}
                selectedKlinik={ptKlinik}
              />

              <div className="space-y-1.5">
                <Label htmlFor="pt-address">Home Address *</Label>
                <AddressAutocomplete
                  value={ptAddress}
                  onTextChange={(v) => { setPtAddress(v); mark("ptAddress"); }}
                  onSelect={handleLocationDetected}
                  placeholder="Search the patient's address…"
                />
                <FieldError msg={errAt("ptAddress")} />
                <p className="text-[11px] text-muted-foreground">
                  Picking a suggestion auto-fills the State and pins it on the map below.
                  Or use “Detect My Location” above if you’re at the patient’s home.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pt-state">State *</Label>
                <select id="pt-state" className={`flex h-11 w-full rounded-lg border bg-background/40 px-3 py-2 text-sm ${borderCls("ptState")}`} value={ptState} onChange={(e) => setPtState(e.target.value)} onBlur={() => mark("ptState")}>
                  <option value="">Select state</option>
                  {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <FieldError msg={errAt("ptState")} />
              </div>

              <div className="flex gap-3">
                <Button variant="outline" size="lg" className="font-display gap-2" onClick={() => setStep(1)}>
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>
                <Button size="lg" className="flex-1 font-display gap-2" onClick={() => goNext(3, STEP2_KEYS, step2Valid)}>
                  Next: Klinik <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* ─── STEP 3: KLINIK & CONFIRM ─── */}
          {step === 3 && (
            <div key="step3" className="animate-fade-up space-y-6">
              <div className="text-center mb-2">
                <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                  <Building2 className="h-7 w-7 text-primary" />
                </div>
                <h2 className="font-display text-2xl font-bold">Referred Clinic</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {ptState ? `Showing clinics in ${ptState}` : "Select a klinik kesihatan"}
                </p>
              </div>

              {ptCoords && (
                <LocationPicker
                  coords={ptCoords}
                  onLocationDetected={handleLocationDetected}
                  onKlinikSelected={setPtKlinik}
                  selectedKlinik={ptKlinik}
                />
              )}

              {/* Klinik search with dropdown */}
              <div className="space-y-1.5 relative">
                <Label htmlFor="klinik-search">Klinik Kesihatan</Label>
                <Input
                  id="klinik-search"
                  placeholder="Search or choose…"
                  value={klinikSearch || ptKlinik}
                  onChange={(e) => { setKlinikSearch(e.target.value); setPtKlinik(""); setShowKlinikDropdown(true); }}
                  onFocus={() => setShowKlinikDropdown(true)}
                />
                {showKlinikDropdown && filteredKliniks.length > 0 && (
                  <div className="absolute z-20 mt-1 w-full max-h-48 overflow-y-auto rounded-lg border border-border bg-card shadow-lg">
                    {filteredKliniks.map((k) => (
                      <button
                        key={k.name}
                        type="button"
                        className="w-full text-left px-4 py-2.5 text-sm hover:bg-primary/10 transition-colors"
                        onClick={() => { setPtKlinik(k.name); setKlinikSearch(""); setShowKlinikDropdown(false); }}
                      >
                        <span className="font-medium">{k.name}</span>
                        <span className="text-muted-foreground ml-2 text-xs">— {k.district}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* ─── Redesigned review ─── */}
              <div className="space-y-3">
                <h3 className="flex items-center gap-2 font-display text-sm font-semibold">
                  <ClipboardCheck className="h-4 w-4 text-primary" />
                  Review &amp; confirm
                </h3>
                <ReviewSection
                  icon={User}
                  title="Caregiver"
                  rows={[
                    ["Name", cgName],
                    ["Relationship", cap(cgRelationship)],
                    ["Phone", cgPhone],
                    ["Occupation", cgOccupation || "—"],
                  ]}
                />
                <ReviewSection
                  icon={Heart}
                  title="Patient"
                  rows={[
                    ["Name", ptName],
                    ["Age", patientAge != null ? `${patientAge} yrs` : "—"],
                    ["Gender", cap(ptGender)],
                    ["Condition", cap(ptCondition)],
                  ]}
                />
                <ReviewSection
                  icon={Building2}
                  title="Location & Clinic"
                  rows={[
                    ["State", ptState || "—"],
                    ["Klinik", ptKlinik || "Not selected"],
                    ["Address", ptAddress || "—"],
                  ]}
                />
              </div>

              <div className="flex gap-3">
                <Button variant="outline" size="lg" className="font-display gap-2" onClick={() => setStep(2)}>
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>
                <Button size="lg" className="flex-1 font-display gap-2 shadow-[0_0_20px_-4px_hsl(var(--guardian-cyan)/0.5)]" disabled={pending} onClick={handleSubmit}>
                  {pending ? <><Loader2 className="h-4 w-4 animate-spin" /> Saving…</> : <><Check className="h-4 w-4" /> Complete Setup</>}
                </Button>
              </div>
            </div>
          )}
        </div>

        <p className="text-[10px] terminal text-center text-muted-foreground mt-4 tracking-widest">
          ● YOUR DATA IS STORED SECURELY IN COMPLIANCE WITH PDPA
        </p>
      </div>
    </div>
  );
}

/* ───────────────────── Helper components ───────────────────── */

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return (
    <p className="flex items-center gap-1 text-xs text-destructive animate-fade-up">
      <AlertCircle className="h-3 w-3 shrink-0" />
      {msg}
    </p>
  );
}

function ReviewSection({
  icon: Icon,
  title,
  rows,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  rows: [string, string][];
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-muted/20">
      <div className="flex items-center gap-2 border-b border-border/60 bg-muted/40 px-4 py-2.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10">
          <Icon className="h-4 w-4 text-primary" />
        </div>
        <span className="text-sm font-semibold">{title}</span>
      </div>
      <dl className="divide-y divide-border/40">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-start justify-between gap-4 px-4 py-2 text-sm">
            <dt className="shrink-0 text-muted-foreground">{k}</dt>
            <dd className="text-right font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
