# SMD Guardian — Full System Architecture & Concept Guide

> **One sentence:** SMD Guardian is an autonomous IoT smart medicine dispenser that
> uses **on-device biometric AI to verify the patient**, **triple sensors to prove
> the pill was actually taken**, a **personalized machine-learning model that stops
> a missed dose *before* it happens (and explains why)**, and a **guard-railed
> medical AI assistant grounded in the patient's real data** — all working without
> a laptop in the loop.

This document is both a **technical reference** and a **concept guide**: every
section has a *"What it is / Why it matters / In plain words"* explanation so you
fully understand — and can defend — the system in front of judges.

It extends the layered IoT stack in [`../ARCHITECTURE.md`](../ARCHITECTURE.md).

---

## 0. The headline — what makes people say "wow"

If a judge remembers only three things, make it these:

1. **🎯 Predict → Prevent.** The system forecasts that a patient is *about to
   miss* a dose and alerts the caregiver **in advance**. Every other product is
   *reactive* ("you missed it yesterday"); ours is **preventive**.
2. **🔒 Proof of dose.** Three independent sensors (face + pill-drop + cup-lift)
   make it physically hard to *fake* taking a pill — something pillboxes and
   reminder apps simply cannot do.
3. **🧠 It's genuinely intelligent at three levels** — *edge AI* (face
   recognition on the device), *predictive ML* (personalized, explainable
   miss-risk), and *generative AI* (a grounded, guard-railed medical assistant).

Everything below explains how those are built and why they're hard to copy.

---

## 1. The problem we solve

Medication **non-adherence** — not taking medicine as prescribed — is one of the
biggest hidden problems in healthcare.

- The **WHO estimates ~50% of chronic-disease patients don't take their medicine
  correctly.**
- It causes avoidable hospital admissions, disease progression, and wasted
  medication — a heavy load on public clinics (*klinik kesihatan*) and families.
- The highest-risk people — **the elderly, those on many medicines
  (polypharmacy), and people with memory decline** — are exactly the ones who
  struggle most with manual pillboxes and phone reminders.

**The fatal gap in today's tools:** a reminder app or pillbox **cannot prove the
right person actually took the right pill at the right time.** A dismissed
reminder, or a compartment emptied into a drawer, looks identical to real
adherence. *You cannot manage what you cannot measure.*

> **SMD Guardian's core idea:** turn "I hope they took it" into **sensor-verified,
> biometric proof of every dose** — and then use AI to *predict and prevent* the
> misses before they happen.

---

## 2. What makes it different (at a glance)

| Capability | Typical pillbox / app | SMD Guardian |
|---|---|---|
| Reminds the patient | ✅ | ✅ (on-device + dashboard) |
| Dispenses automatically | Some | ✅ 31-slot motorised carousel |
| **Proves *who* took it** | ❌ | ✅ **Face recognition (biometric)** |
| **Proves the pill actually dropped** | ❌ | ✅ **IR drop sensor** |
| **Proves the cup was lifted to take it** | ❌ | ✅ **Load cell (weight transition)** |
| Works without internet | Rarely | ✅ Autonomous brain + battery-backed clock |
| **Predicts *future* misses** | ❌ | ✅ **Personalized, explainable ML** |
| **Acts before a miss (prevent)** | ❌ | ✅ **Proactive risk alerts** |
| Caregiver insight + AI Q&A | ❌ | ✅ Dashboard + grounded, guard-railed AI |
| Real industrial IoT protocol | ❌ | ✅ MQTT pub/sub over TLS (AWS/Azure-grade) |

---

## 3. The three layers of intelligence (the AI/ML story)

This is the part to present hardest. Your system is intelligent at **three
distinct levels** — most student projects have *one* at best.

### 3.1 🎯 Predictive ML — *"stop the miss before it happens"* (THE HEADLINE)

**What it is.** A machine-learning model that looks at a patient's dosing history
and outputs a **probability that the *next* dose will be missed**. When that
probability crosses a threshold, the system fires a **proactive "prevent" alert**
to the caregiver — *before* the dose is even due.

**How the loop works (Predict → Prevent):**
```
Past doses (taken/missed, times, punctuality)
   → 8 engineered features
   → personalized neural network  →  miss-risk %  (e.g. 0.61)
   → if risk ≥ 0.55  →  proactive caregiver alert: "Likely to miss the 8pm dose"
   → caregiver intervenes  →  the miss is prevented
```
(Code: `src/lib/ml/risk-service.ts` + the `"risk"` notification in
`src/app/api/notifications/route.ts`, threshold `0.55`.)

**Why it matters.** This flips the whole product from *reactive* to *preventive*.
A pillbox tells you about a problem **after** it happened and **after** harm may
have occurred. SMD Guardian tells you **a problem is coming** while you can still
stop it. In healthcare, prevention is the entire game.

**The model, explained simply:**
- It's a small **neural network** (TensorFlow.js) — `8 inputs → 16 neurons →
  dropout → 8 neurons → 1 output (a probability)`.
- *In plain words:* it learns patterns like *"this patient often skips the
  weekend evening dose after a couple of late ones"* and turns that into a number.

**🔑 The clever bit — class weighting (be ready to explain this):**
- Most doses in real life are *taken*, so the data is **imbalanced** (~90% "taken",
  ~10% "missed"). A naive model would just **always predict "taken"** and score
  ~90% "accuracy" while being **useless** — it would never warn you.
- We fix this by **weighting the rare "missed" class more heavily** during
  training, forcing the model to actually learn the misses (the cases we care
  about). (Code: `adherence-model.ts`, inverse-frequency `classWeight`.)
- *This is why we don't brag about raw accuracy* — we deliberately trade a little
  accuracy for **catching more of the real misses** (recall). That's the correct
  trade-off for a safety tool. Performance: **AUC ≈ 0.72, miss-recall ≈ 62%**.

> **What is AUC?** A score from 0.5 (random guessing) to 1.0 (perfect) for how well
> a model separates two classes. ~0.72 means a *useful early-warning signal* — not
> a clinical diagnosis, and we present it honestly as such.

### 3.2 🔍 Explainable AI — *"and here's *why*"*

**What it is.** The model never gives a bare number. Every risk score comes with
**human-readable reasons**, e.g.:
- *"Weekend evening (historically weak)"*
- *"3 consecutive misses"*
- *"Low 7-day adherence (54%)"*
- *"Often late (~25 min)"*

(Code: `risk-service.ts → deriveFactors()`.)

**Why it matters.** "Black box says 61%" earns no trust. **Explainable AI (XAI)**
is one of the most important themes in modern, responsible AI — a caregiver (and a
judge) can *see the reasoning* and act on it. This turns a prediction into a
**decision a human can trust and use.**

### 3.3 🧠 Personalized, continuously-learning model

**What it is.** The system trains a **separate model for each patient**, and
**retrains it automatically** as new dose events arrive (daily, or after ~20 new
events). It's seeded with realistic synthetic data so it works on day one, then
**adapts to the individual** over time. (Code: `risk-service.ts` per-patient
`cache` + retrain logic.)

**Why it matters.** Grandma's patterns aren't your patterns. A **personalized
model that keeps learning** is far more powerful than one fixed model for
everyone — *"the longer you use it, the better it knows you."* This is the same
principle (online/continual learning + personalization) used by real recommender
and health systems.

### 3.4 📷 Edge biometric AI — face recognition *on the device*

**What it is.** The **HuskyLens** camera runs a **face-recognition neural
network directly on the hardware** — no cloud, no internet needed for the
match. The dispenser only unlocks for the enrolled patient (ID 1).

**Why it matters.** This is "**edge AI**" — running a neural network on a tiny
embedded device instead of a server. It's **fast, private (the face never leaves
the device), and works offline.** It's also the **visual showstopper** at a
booth: an unknown face gets *"Access Denied — Unknown User"*, the real patient
gets *"Hi ‹name›!"*.

### 3.5 💬 Generative AI — *Guardian AI*, grounded and guard-railed

**What it is.** A caregiver chat assistant powered by Google **Gemini**
(`src/app/api/ai/chat/route.ts`), with three deliberate engineering choices:

1. **Grounded in real data (RAG-style).** Before answering, the system builds a
   compact summary of the patient's *actual* telemetry — adherence %, time-of-day
   patterns, streak, punctuality, device status, inventory, medications
   (`src/lib/ai/patient-context.ts`) — and feeds it to the model. So answers are
   **specific and factual**, not generic.
   > **What is grounding / RAG?** *Retrieval-Augmented Generation* = give the LLM
   > the real facts it needs *at question time* so it answers from your data
   > instead of "hallucinating." This is how serious AI products stay accurate.

2. **Guard-railed (scoped).** It only answers about the patient, medication,
   adherence, the dispenser, and health literacy. Off-topic asks (recipes,
   trivia, coding) are **politely declined and steered back** — it will not drift
   into a generic chatbot. *This is responsible, safe AI design.*

3. **Multimodal + safe.** It can read an attached image (e.g. a medication
   label) when relevant, and it **never gives a clinical diagnosis** — it always
   defers dosage/clinical calls to the doctor or pharmacist.

It also **auto-generates doctor-visit reports** from the same grounded data.

---

## 4. The verification engine — *proof of dose*

The scientific heart of the device. One dose passes through a **multi-sensor
state machine** (`backend-pico/firmware/main.py → attempt_dose`). Each stage
emits a boolean stored with the dose, so every record has an auditable trail.

```
 Phase A  APPROACH     Ultrasonic detects the patient within 30 cm
 Phase B  AUTHENTICATE HuskyLens face recognition must return enrolled ID 1
                        └─ verified_face ✅   (else "Access Denied / Unknown User")
 Phase C  DISPENSE     Stepper rotates the carousel to the next compartment
 Phase D  PILL DROP    IR sensor confirms a pill physically fell
                        └─ verified_ir ✅
 Phase E  CUP LIFT     HX711 load cell detects the cup lifted (weight drops)…
 Phase F  MOTION       …raised toward the mouth (HuskyLens object tracking)…
 Phase G  CUP RETURN   …and returned (weight restored)
                        └─ verified_load ✅
 → Result: "taken" (all checks) / "missed" (no auth in window) / "skipped"
```

**Why three independent signals? (this is the novelty — explain it well):**
This is called **sensor fusion** — combining several independent measurements
into one trustworthy conclusion.
- **Face** proves *who* (the right person).
- **IR drop** proves *what* (a pill really came out).
- **Load cell** proves *the act* (the cup was lifted to take it, not tipped away).
- Any single sensor can glitch or be fooled, but **all three together are hard to
  fake**, while the system stays **tolerant of one sensor hiccup**. That balance —
  hard to cheat, robust to noise — is the engineering win.

**Autonomy & resilience (the device is self-sufficient):**
- **DS3231 battery-backed clock** → correct time even with no Wi-Fi/NTP.
- **Retained MQTT schedule** → the device has its plan the instant it connects.
- **Time-bounded windows** → an un-authenticated dose is auto-logged `missed`; the
  carousel never drifts (exact fractional half-stepping, 4096 steps/turn).

---

## 5. Layered architecture (bottom → top)

```
 L7  User          📱 Caregiver / nurse, on a smartphone browser
 L6  Presentation  Next.js 15 dashboard + Guardian AI   ── Vercel
 L5  Data          Supabase (PostgreSQL + Auth + RLS)   ── managed cloud
 L4  Integration   MQTT⇄Supabase bridge worker          ── Railway (Docker)
 L3  Messaging     HiveMQ Cloud (MQTT broker, TLS)      ── managed cloud
 L2  Transport     Wi-Fi + MQTT over TLS (8883)
 L1  Firmware      MicroPython main.py (autonomous brain)── on the Pico flash
 L0  Hardware      Pico 2 W + sensors + actuators        ── the physical device
```

> **Mental model:** *the device speaks **MQTT** at the edge; the cloud speaks
> **HTTPS** to the database.* The decision-making and verification live **on the
> device**, so a network blip never stops a dose.

**Why MQTT and not a normal web API? (a classic judge question):**
- **What is MQTT?** A lightweight **publish/subscribe** messaging protocol built
  for IoT. Devices *publish* to "topics"; subscribers *receive* instantly.
- **Why it's better here than HTTP polling:** real-time **push** (schedule
  changes reach the device in seconds, no constant asking), **lower power**, a
  **retained message** so the device gets its schedule the moment it connects, and
  **Last-Will** so the broker auto-marks a device *offline* if it drops.
- **Credibility:** it's the **same pattern AWS IoT and Azure IoT Hub use** — this
  is industrial IoT engineering, not a hobby hack.

Full per-layer detail, the topic tree, and deployment hosts are in
[`../ARCHITECTURE.md`](../ARCHITECTURE.md).

---

## 6. The caregiver dashboard (feature catalogue)

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind · shadcn, on **Vercel**.

| Area | What it does |
|---|---|
| **Live dashboard** | Today's doses, next-dose clock, device online/offline (heartbeat ≤120 s), adherence %, refill estimate |
| **Risk gauge** | The ML miss-risk for the next dose, with explainable factors |
| **Predict→Prevent alerts** | Proactive "likely to miss" notifications before the dose |
| **Guardian AI** | Streaming, data-grounded, guard-railed medical assistant |
| **Adherence calendar & insights** | Forensic per-dose timeline with verification flags; CSV export |
| **Microlearning** | Condition-tailored 30-sec care playbooks that escalate on risk |
| **Medications** | Edit meds/times; pushed to the device within one heartbeat |
| **Appointments** | Klinik-kesihatan aware scheduling with map/location picker |
| **Admin fleet console** | Role-gated hardware ops: fleet, devices, errors, audit log |
| **Doctor report** | One-click AI-written adherence summary for clinic visits |

---

## 7. Security & privacy model (responsible by design)

Healthcare data demands real division of duties — enforced **in the database**,
not just the UI:

- **Row-Level Security (RLS) everywhere** — a caregiver sees only *their own*
  patients.
- **Admins have NO access to patient medical data** — they get hardware telemetry
  through sanitised `SECURITY DEFINER` functions (no device→patient linkage) and
  aggregate counts only. *A technician can fix a device without ever learning who
  the patient is.*
- **Service-role key is server-side only** (never shipped to the browser).
- **TLS everywhere** — device ↔ broker ↔ worker over MQTT/TLS (8883); all web/data
  hops HTTPS.
- **Edge biometrics** — the face template stays **on the device**; faces are not
  uploaded to the cloud.

---

## 8. Hardware bill of materials (prototype)

| Component | Role | Est. unit cost (RM)\* |
|---|---|---|
| Raspberry Pi Pico 2 W | Microcontroller + Wi-Fi (the brain) | 35 |
| HuskyLens AI camera | Edge face recognition + object tracking | 165 |
| 28BYJ-48 stepper + ULN2003 | 31-slot carousel drive | 12 |
| HX711 + load cell | Cup weight / lift detection | 12 |
| IR sensor module | Pill-drop confirmation | 4 |
| HC-SR04 ultrasonic | Patient approach detection | 5 |
| 20×4 I²C LCD | On-device status/instructions | 20 |
| DS3231 RTC (battery-backed) | Accurate offline time | 9 |
| Active buzzer | Audible alerts | 3 |
| Frame, wiring, 5 V supply, carousel body | Enclosure & power | 60 |
| **Estimated prototype BOM total** | | **≈ RM 325** |

\* *Indicative Malaysian retail prices for one prototype — confirm against your
receipts. Unit cost drops sharply at volume.* **Recurring cloud cost: RM 0** —
HiveMQ, Supabase, Vercel, Railway all run on free tiers for the prototype/pilot.

---

## 9. Deployment topology

| Layer | Component | Hosted on |
|---|---|---|
| L0–L2 | Pico firmware (MicroPython) | The physical device (flash) |
| L3 | MQTT broker | HiveMQ Cloud (free tier, TLS) |
| L4 | MQTT⇄Supabase bridge worker | Railway (Docker, always-on worker) |
| L5 | Database + Auth | Supabase |
| L6 | Dashboard + ML serving + AI | Vercel |
| AI | Guardian AI / doctor report | Google Gemini API |

> **Operational note:** the bridge worker (L4) **must stay always-on** — it's the
> only thing that writes device heartbeats into Supabase. If it's down, the device
> can be powered and connected yet still show **offline** on the dashboard.

---

## 10. Data model (Supabase / PostgreSQL)

Core tables (`supabase/schema.sql`): `profiles`, `patients`, `medications`,
`devices`, `dose_events`, `inventory`, `appointments`, `hardware_errors`.
`dose_events` is the audit spine — `event` (taken/missed/skipped),
`scheduled_for`, `occurred_at`, the three verification booleans, `confidence`,
and `remaining_stock`. **This same table is the training data for the ML model** —
the device's verified history *is* the dataset.

---

## 11. Technology stack summary

- **Firmware:** MicroPython (Raspberry Pi Pico 2 W)
- **Edge AI:** HuskyLens (on-device face recognition + object tracking)
- **Messaging:** MQTT (HiveMQ Cloud) + `paho-mqtt` worker
- **Integration:** Python bridge worker (Railway, Docker)
- **Database:** Supabase — PostgreSQL, Auth, RLS, Realtime
- **Web:** Next.js 15, React 19, TypeScript, Tailwind, shadcn, Recharts, React-Three-Fiber, Leaflet
- **Predictive ML:** TensorFlow.js (per-patient neural network, class-weighted, explainable)
- **Generative AI:** Google Gemini (grounded + guard-railed)
- **Hosting:** Vercel (web), Railway (worker), HiveMQ + Supabase (managed)

---

## 12. The 3-sentence summary (memorise it)

> *SMD Guardian is an autonomous smart dispenser that biometrically verifies the
> patient and proves — with three independent sensors — that a pill was truly
> taken. A personalized, explainable machine-learning model predicts who's about
> to miss a dose and alerts the caregiver to **prevent** it, while a guard-railed
> medical AI assistant answers questions grounded in the patient's real data. It's
> a complete, working prototype built on industrial-grade IoT (MQTT) for under
> RM325, with zero recurring cloud cost.*
