"use client";

import { useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  User, Heart, ChevronRight, ChevronLeft, Check,
  MapPin, Phone, Briefcase, Building2, Users,
  Ruler, Weight, Calendar, Activity, Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { STATES, KLINIK_KESIHATAN, filterKlinikByAddress } from "@/lib/klinik-kesihatan";

type Step = 1 | 2 | 3;

const RELATIONSHIPS = [
  "Son", "Daughter", "Spouse", "Parent", "Sibling",
  "Nurse", "Caretaker", "Other",
];

const CONDITIONS = [
  "Diabetes", "Hypertension", "Heart Disease", "Asthma / COPD",
  "Stroke Recovery", "Kidney Disease", "Cancer",
  "Alzheimer's / Dementia", "Arthritis", "Other",
];

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [pending, startTransition] = useTransition();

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

  // Auto-filter klinik based on state
  const filteredKliniks = useMemo(() => {
    const byState = ptState
      ? KLINIK_KESIHATAN.filter((k) => k.state === ptState)
      : KLINIK_KESIHATAN;
    if (!klinikSearch) return byState.slice(0, 10);
    const q = klinikSearch.toLowerCase();
    return byState.filter((k) => k.name.toLowerCase().includes(q)).slice(0, 10);
  }, [ptState, klinikSearch]);

  const canProceedStep1 = cgName && cgGender && cgRelationship && cgPhone;
  const canProceedStep2 = ptName && ptDob && ptGender && ptAddress && ptState && ptCondition;

  async function handleSubmit() {
    startTransition(async () => {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) { toast.error("Session expired"); return; }

        // Update caregiver profile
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
        {/* Progress indicator */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`h-9 w-9 rounded-full flex items-center justify-center text-sm font-semibold transition-all ${
                  s < step
                    ? "bg-primary text-primary-foreground"
                    : s === step
                    ? "bg-primary text-primary-foreground shadow-[0_0_20px_-2px_hsl(var(--guardian-cyan)/0.6)]"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {s < step ? <Check className="h-4 w-4" /> : s}
              </div>
              {s < 3 && (
                <div className={`w-16 h-0.5 ${s < step ? "bg-primary" : "bg-muted"}`} />
              )}
            </div>
          ))}
        </div>

        <div className="surface px-8 py-10 scan-frame">
          {/* ─── STEP 1: CAREGIVER ─── */}
          {step === 1 && (
            <div className="animate-fade-up space-y-6">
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
                    <Input id="cg-name" className="pl-10" placeholder="Ahmad bin Ali" value={cgName} onChange={(e) => setCgName(e.target.value)} required />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cg-gender">Gender *</Label>
                  <select id="cg-gender" className="flex h-11 w-full rounded-lg border border-input bg-background/40 px-3 py-2 text-sm" value={cgGender} onChange={(e) => setCgGender(e.target.value)}>
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                    <option value="prefer_not">Prefer not to say</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cg-relationship">Relationship to Patient *</Label>
                  <div className="relative">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                    <select id="cg-relationship" className="flex h-11 w-full rounded-lg border border-input bg-background/40 pl-10 pr-3 py-2 text-sm" value={cgRelationship} onChange={(e) => setCgRelationship(e.target.value)}>
                      <option value="">Select relationship</option>
                      {RELATIONSHIPS.map((r) => <option key={r} value={r.toLowerCase()}>{r}</option>)}
                    </select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cg-phone">Phone Number *</Label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                    <Input id="cg-phone" className="pl-10" placeholder="012-3456789" value={cgPhone} onChange={(e) => setCgPhone(e.target.value)} required />
                  </div>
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
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground/70" />
                  <textarea id="cg-home" rows={2} className="flex w-full rounded-lg border border-input bg-background/40 pl-10 pr-3 py-2.5 text-sm resize-none" placeholder="Full home address" value={cgHomeAddress} onChange={(e) => setCgHomeAddress(e.target.value)} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cg-company">Company Address</Label>
                <div className="relative">
                  <Building2 className="absolute left-3 top-3 h-4 w-4 text-muted-foreground/70" />
                  <textarea id="cg-company" rows={2} className="flex w-full rounded-lg border border-input bg-background/40 pl-10 pr-3 py-2.5 text-sm resize-none" placeholder="Company / workplace address" value={cgCompanyAddress} onChange={(e) => setCgCompanyAddress(e.target.value)} />
                </div>
              </div>

              <Button size="lg" className="w-full font-display gap-2" disabled={!canProceedStep1} onClick={() => setStep(2)}>
                Next: Patient Info <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}

          {/* ─── STEP 2: PATIENT ─── */}
          {step === 2 && (
            <div className="animate-fade-up space-y-6">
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
                  <Input id="pt-name" placeholder="Fatimah binti Hassan" value={ptName} onChange={(e) => setPtName(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pt-dob">Date of Birth *</Label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                    <Input id="pt-dob" type="date" className="pl-10" value={ptDob} onChange={(e) => setPtDob(e.target.value)} required />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pt-gender">Gender *</Label>
                  <select id="pt-gender" className="flex h-11 w-full rounded-lg border border-input bg-background/40 px-3 py-2 text-sm" value={ptGender} onChange={(e) => setPtGender(e.target.value)}>
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                    <option value="prefer_not">Prefer not to say</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="pt-condition">Medical Condition *</Label>
                  <div className="relative">
                    <Activity className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/70" />
                    <select id="pt-condition" className="flex h-11 w-full rounded-lg border border-input bg-background/40 pl-10 pr-3 py-2 text-sm" value={ptCondition} onChange={(e) => setPtCondition(e.target.value)}>
                      <option value="">Select condition</option>
                      {CONDITIONS.map((c) => <option key={c} value={c.toLowerCase()}>{c}</option>)}
                    </select>
                  </div>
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

              <div className="space-y-1.5">
                <Label htmlFor="pt-address">Home Address *</Label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground/70" />
                  <textarea id="pt-address" rows={2} className="flex w-full rounded-lg border border-input bg-background/40 pl-10 pr-3 py-2.5 text-sm resize-none" placeholder="Full address" value={ptAddress} onChange={(e) => setPtAddress(e.target.value)} />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pt-state">State *</Label>
                <select id="pt-state" className="flex h-11 w-full rounded-lg border border-input bg-background/40 px-3 py-2 text-sm" value={ptState} onChange={(e) => setPtState(e.target.value)}>
                  <option value="">Select state</option>
                  {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" size="lg" className="font-display gap-2" onClick={() => setStep(1)}>
                  <ChevronLeft className="h-4 w-4" /> Back
                </Button>
                <Button size="lg" className="flex-1 font-display gap-2" disabled={!canProceedStep2} onClick={() => setStep(3)}>
                  Next: Klinik <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* ─── STEP 3: KLINIK & CONFIRM ─── */}
          {step === 3 && (
            <div className="animate-fade-up space-y-6">
              <div className="text-center mb-2">
                <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                  <Building2 className="h-7 w-7 text-primary" />
                </div>
                <h2 className="font-display text-2xl font-bold">Referred Clinic</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  {ptState ? `Showing clinics in ${ptState}` : "Select a klinik kesihatan"}
                </p>
              </div>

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

              {/* Summary card */}
              <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
                <p className="terminal text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Summary</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div><span className="text-muted-foreground">Caregiver:</span> {cgName}</div>
                  <div><span className="text-muted-foreground">Relationship:</span> {cgRelationship}</div>
                  <div><span className="text-muted-foreground">Patient:</span> {ptName}</div>
                  <div><span className="text-muted-foreground">Condition:</span> {ptCondition}</div>
                  <div><span className="text-muted-foreground">State:</span> {ptState}</div>
                  <div><span className="text-muted-foreground">Klinik:</span> {ptKlinik || "—"}</div>
                </div>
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
