"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { X, ArrowRight, ArrowLeft, User, HeartPulse, Shield, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { cn, calculateAge } from "@/lib/utils";

const steps = [
  { id: 1, label: "Patient", icon: User },
  { id: 2, label: "Medical", icon: HeartPulse },
  { id: 3, label: "Caregiver", icon: Shield },
] as const;

export default function PatientRegistrationPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    full_name: "",
    date_of_birth: "",
    biological_sex: "",
    height_cm: "",
    weight_kg: "",
    primary_condition: "",
    ethnicity: "",
    religion: "",
    address: "",
    guardian_name: "",
    guardian_relationship: "",
    guardian_phone: "",
  });

  const age = form.date_of_birth ? calculateAge(form.date_of_birth) : null;

  const update = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    try {
      const res = await fetch("/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          height_cm: form.height_cm ? parseFloat(form.height_cm) : null,
          weight_kg: form.weight_kg ? parseFloat(form.weight_kg) : null,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Failed to register");
      }
      toast.success("Patient registered");
      router.push("/dashboard");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Registration failed");
    }
  };

  return (
    <main className="min-h-screen">
      <header className="h-16 border-b border-border flex items-center justify-between px-6">
        <Link href="/dashboard" className="font-display text-lg font-semibold text-primary">
          SDM Caregiver
        </Link>
        <Link
          href="/dashboard"
          className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground hover:text-foreground"
        >
          <X className="h-4 w-4" /> Cancel Registration
        </Link>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="text-center mb-10">
          <h1 className="font-display text-4xl font-bold">New Patient Registration</h1>
          <p className="text-sm text-muted-foreground mt-2">
            Complete the following steps to securely register a new patient in the SDM monitoring
            system.
          </p>
        </div>

        {/* Stepper */}
        <div className="flex items-center justify-center mb-10">
          {steps.map((s, idx) => {
            const isActive = step === s.id;
            const isDone = step > s.id;
            const Icon = s.icon;
            return (
              <div key={s.id} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div
                    className={cn(
                      "h-10 w-10 rounded-full border-2 flex items-center justify-center transition-all",
                      isActive && "border-primary bg-primary/10 text-primary shadow-[0_0_16px_-4px_hsl(var(--guardian-cyan))]",
                      isDone && "border-primary bg-primary text-primary-foreground",
                      !isActive && !isDone && "border-border text-muted-foreground",
                    )}
                  >
                    {isDone ? <Check className="h-4 w-4" /> : <span className="text-sm font-semibold">{s.id}</span>}
                  </div>
                  <span
                    className={cn(
                      "mt-2 text-[10px] uppercase tracking-[0.18em] font-semibold",
                      isActive ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    {s.label}
                  </span>
                </div>
                {idx < steps.length - 1 && (
                  <div
                    className={cn(
                      "w-16 h-px mx-3 mb-5",
                      step > s.id ? "bg-primary" : "bg-border",
                    )}
                  />
                )}
              </div>
            );
          })}
        </div>

        <Card className="p-8">
          {step === 1 && (
            <Step
              icon={<User className="h-4 w-4" />}
              title="Patient Information"
              subtitle="Step 1 of 3: Primary demographic details."
            >
              <Field label="Full Legal Name" required>
                <Input
                  value={form.full_name}
                  onChange={(e) => update("full_name", e.target.value)}
                  placeholder="Enter patient's full name"
                />
              </Field>
              <div className="grid md:grid-cols-2 gap-4">
                <Field label="Date of Birth" required>
                  <Input
                    type="date"
                    value={form.date_of_birth}
                    onChange={(e) => update("date_of_birth", e.target.value)}
                  />
                </Field>
                <Field label="Calculated Age">
                  <Input
                    disabled
                    value={age ? `${age.years} Yrs, ${age.months} Mos` : "-- Yrs, -- Mos"}
                    className="terminal"
                  />
                </Field>
              </div>
              <div className="grid md:grid-cols-3 gap-4">
                <Field label="Biological Sex" required>
                  <select
                    value={form.biological_sex}
                    onChange={(e) => update("biological_sex", e.target.value)}
                    className="flex h-11 w-full rounded-lg border border-input bg-background/40 px-3 text-sm"
                  >
                    <option value="">Select option</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                    <option value="prefer_not">Prefer not to say</option>
                  </select>
                </Field>
                <Field label="Height (cm)">
                  <Input
                    type="number"
                    value={form.height_cm}
                    onChange={(e) => update("height_cm", e.target.value)}
                    placeholder="0.0"
                  />
                </Field>
                <Field label="Weight (kg)">
                  <Input
                    type="number"
                    value={form.weight_kg}
                    onChange={(e) => update("weight_kg", e.target.value)}
                    placeholder="0.0"
                  />
                </Field>
              </div>
            </Step>
          )}

          {step === 2 && (
            <Step
              icon={<HeartPulse className="h-4 w-4" />}
              title="Medical Background"
              subtitle="Step 2 of 3: Conditions and cultural context."
            >
              <Field label="Primary Condition">
                <Input
                  value={form.primary_condition}
                  onChange={(e) => update("primary_condition", e.target.value)}
                  placeholder="e.g. Hypertension"
                />
              </Field>
              <div className="grid md:grid-cols-2 gap-4">
                <Field label="Ethnicity">
                  <Input
                    value={form.ethnicity}
                    onChange={(e) => update("ethnicity", e.target.value)}
                  />
                </Field>
                <Field label="Religion">
                  <Input value={form.religion} onChange={(e) => update("religion", e.target.value)} />
                </Field>
              </div>
              <Field label="Address">
                <Input value={form.address} onChange={(e) => update("address", e.target.value)} />
              </Field>
            </Step>
          )}

          {step === 3 && (
            <Step
              icon={<Shield className="h-4 w-4" />}
              title="Caregiver / Guardian"
              subtitle="Step 3 of 3: Emergency contact and relationship."
            >
              <Field label="Guardian Name">
                <Input
                  value={form.guardian_name}
                  onChange={(e) => update("guardian_name", e.target.value)}
                />
              </Field>
              <div className="grid md:grid-cols-2 gap-4">
                <Field label="Relationship">
                  <Input
                    value={form.guardian_relationship}
                    onChange={(e) => update("guardian_relationship", e.target.value)}
                    placeholder="e.g. Daughter"
                  />
                </Field>
                <Field label="Phone">
                  <Input
                    value={form.guardian_phone}
                    onChange={(e) => update("guardian_phone", e.target.value)}
                    placeholder="+60 12-345 6789"
                  />
                </Field>
              </div>
            </Step>
          )}

          <div className="flex justify-between items-center mt-8 pt-6 border-t border-border">
            {step > 1 ? (
              <Button variant="outline" onClick={() => setStep(step - 1)} className="gap-2">
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
            ) : (
              <Link href="/dashboard">
                <Button variant="outline">Cancel</Button>
              </Link>
            )}
            {step < 3 ? (
              <Button onClick={() => setStep(step + 1)} className="gap-2">
                Next Step <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={submit} className="gap-2">
                Complete Registration <Check className="h-4 w-4" />
              </Button>
            )}
          </div>
        </Card>
      </div>
    </main>
  );
}

function Step({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-5">
      <div className="border-b border-border pb-4 mb-2">
        <h2 className="font-display text-xl font-semibold text-primary flex items-center gap-2">
          {icon} {title}
        </h2>
        <p className="terminal text-xs text-muted-foreground mt-1">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label>
        {label}
        {required && <span className="text-primary ml-1">*</span>}
      </Label>
      {children}
    </div>
  );
}
