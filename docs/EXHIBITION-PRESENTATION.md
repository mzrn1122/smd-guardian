# SMD Guardian — Exhibition Presentation Pack

Your complete kit to present and **score high**: a memorised pitch, a slide deck
that leads with the "wow," a **rubric-by-rubric strategy**, a **live demo
script**, and a **Q&A sheet** — plus *concept explainers* so you understand and
can defend every claim.

> ⚠️ Items only you know are marked `‹CONFIRM›` (costs, competitions, IPR, names).
> Fill them before the panel.

---

## 0. The 30-second pitch (memorise word-for-word)

> "Half of all chronic-disease patients don't take their medicine correctly — and
> today's pillboxes and apps can't even prove the right person took the right
> pill. **SMD Guardian is an autonomous smart dispenser that biometrically
> verifies the patient's face, confirms the pill physically dropped, and senses
> the cup lifted to the mouth — three independent proofs of every dose.** But the
> real breakthrough is this: a personalized AI model **predicts who's about to
> miss a dose and alerts the caregiver to *prevent* it — before it happens**. It
> runs without a laptop, on the same industrial IoT protocol AWS uses, with a
> guard-railed medical AI assistant. It's a complete working prototype, built for
> under ‹RM325›, with zero recurring cloud cost."

**Why this pitch works:** it states the *problem*, the *unique solution* (proof of
dose), and the *wow* (predict→prevent) in 30 seconds — the three things judges
remember.

---

## 1. Slide deck outline (11–13 slides) — *leads with impact*

| # | Slide | Core message |
|---|---|---|
| 1 | **Title** | "SMD Guardian — AI That *Proves* and *Predicts* Medication Adherence." Logo, team, institution, hero photo of the device. |
| 2 | **The Problem** | WHO: ~50% non-adherence in chronic disease → hospitalisations, wasted meds, caregiver burden. **The gap: no reminder can prove a dose was truly taken.** |
| 3 | **Who suffers most** | Elderly, polypharmacy, cognitive decline; strain on *klinik kesihatan* and families. (Local relevance = social-impact points.) |
| 4 | **Our Solution (the big idea)** | Device photo + one line: *"Verify the dose. Predict the miss. Prevent the harm."* |
| 5 | **⭐ Proof of Dose** | The Phase A→G diagram. *Three independent sensors* (face + IR drop + load-cell) = **sensor fusion** judges can't unsee. |
| 6 | **⭐ Predict → Prevent (the headline)** | The ML loop: history → risk % → proactive alert *before* the dose. "Reactive products tell you *after*. Ours warns you *before*." |
| 7 | **⭐ Explainable + Personalized AI** | Risk comes with *reasons* ("3 consecutive misses", "weekend evening weak"); a model that **learns each patient** and improves over time. |
| 8 | **Guardian AI assistant** | Grounded in real telemetry (RAG), guard-railed to healthcare, multimodal, auto doctor-reports. |
| 9 | **Architecture** | L0–L7 diagram. Punchline: *"Brain on the device, MQTT at the edge — works offline."* |
| 10 | **⭐ Live demo** | Switch to the real device + dashboard (script in §3). |
| 11 | **Impact & sustainability** | RoHS parts, reusable carousel (no single-use blister waste), low-power, social good. |
| 12 | **Cost, market & roadmap** | BOM ≈ ‹RM325›, RM0 cloud, business model, comparison vs commercial dispensers, future plan. |
| 13 | **Close / IPR / the ask** | ‹IPR status›, recognition, what you seek (pilot, funding, mentorship). |

Keep slides **visual** — diagrams + device photo, not paragraphs. The ⭐ slides
are your scoring engine; rehearse them hardest.

---

## 2. Rubric-by-rubric scoring strategy

> Your listed weights sum to 60%, so **Originality and Usefulness carry the
> remaining ~40%** (typically ~20% each). They matter *most* — prepare them best.

### ⭐ Originality / Novelty *(high weight)*
- The novelty is **proof of dose + predict-to-prevent**, not just reminding.
  Fusing **face + IR + load-cell** verification with a **predictive,
  explainable, per-patient ML model** in one medical device is uncommon even in
  commercial products.
- **Three levels of intelligence in one product:** *edge AI* (on-device face
  recognition), *predictive ML* (personalized miss-risk), *generative AI*
  (grounded, guard-railed assistant). Most projects have one at best.
- **Autonomous edge brain** — decides *when* and verifies *locally*; cloud is
  optional for the safety-critical path.
- **Industrial IoT, not a hobby poll** — MQTT pub/sub over TLS, retained
  schedule, Last-Will presence (the AWS/Azure pattern).
- Honest framing: the invention is the **integration and elevation** of building
  blocks into a novel, coherent, *preventive* medical system.

### ⭐ Usefulness *(high weight)*
- Solves a measurable, expensive problem (adherence) with **auditable proof per
  dose** — useful to patients, caregivers, **and** clinicians.
- Contributions: **health** (better adherence, fewer admissions), **safety**
  (right person/pill/time), **social** (relieves caregiver anxiety; doctor
  reports), **health-system/policy** (fleet + audit log for public clinics).
- **Predict→prevent** means it doesn't just *record* problems — it *stops* them.
- Works **offline** → usable in low-connectivity settings.

### Competition / Collaboration *(5%)*
- ‹CONFIRM› competitions entered / awards, and team member roles.
- Highlight the **multi-disciplinary scope** you covered: embedded firmware +
  cloud IoT + machine learning + generative AI + UX + security. Mention
  supervisor / *klinik kesihatan* relevance / any clinical input.

### Commercial Potentialities & Readiness *(10%)*
- **Market need:** ageing population, rising chronic disease, caregiver shortage.
- **Comparable products:** Hero, MedMinder, Philips/PillDrop — usually **US$
  hundreds + monthly subscription**, and **without biometric proof or predictive
  prevention**. Ours is **cheaper and smarter**.
- **Readiness:** a **working end-to-end prototype** — real hardware, deployed
  cloud, live dashboard. Not a mock-up.
- **Business model:** device sale + optional caregiver subscription; **B2B/B2G**
  to clinics, hospitals, aged-care.
- **Roadmap:** clinic pilot → multi-patient fleet → liveness detection →
  regulatory path → manufacturing partner.

### Environmental Friendliness / Contribution to Society *(15%)*
- **RoHS:** built from standard **RoHS-compliant** modules (no restricted
  hazardous substances beyond limits). ‹CONFIRM for your specific parts.›
- **Reusable & low-waste:** the **refillable 31-slot carousel replaces single-use
  blister/sachet packaging** and disposable weekly pill organisers.
- **Low power:** 5 V; runs from a USB charger, power bank, or solar.
- **Repairable/recyclable:** modular electronics — replace one sensor instead of
  discarding the whole device.
- **Digital-first:** dashboard + AI reports cut paper records.
- **Society:** supports independent living for the elderly; eases caregiver and
  public-clinic burden.

### ROI / Production Cost / Costing *(5%)*
- **Prototype BOM ≈ ‹RM325›** (itemised in `SYSTEM-ARCHITECTURE.md` §8);
  **recurring cloud cost RM0** on free tiers.
- **At volume:** bulk components + custom carousel mould drop the unit cost.
- **ROI logic:** one avoided hospital admission (often **thousands of RM**) pays
  for many devices → strong value case for clinics/insurers, not just households.
- Put the **itemised cost table on screen** — judges reward clear costing.

### Academic Recognition or IPR *(5%)*
- ‹CONFIRM› any publication, conference, poster, or filed patent / utility
  innovation / copyright. *Indexed journal + patent scores highest* — if you have
  any filing or intent, **say so explicitly.**
- If none yet: state your **IPR intent** (e.g. file a utility innovation on the
  *multi-sensor dose-verification method* and the *predict-to-prevent loop*) and
  that the work is **original and self-authored**.

### ⭐ Presentation & Demonstration *(20% — second highest)*
- **Run a live demo** (with a flawless recorded fallback). A working dispense
  beats any slide.
- Show **depth**: explain *why* MQTT over HTTP, *why* class weighting, *why* three
  sensors, *how* it works offline, *what* grounding/RAG means. (All explained in
  the architecture doc and §4 below.)
- Rehearse timing, assign speaking roles, pre-load the dashboard, charge devices.
- Stay calm and structured — **clarity and understanding** score here, not jargon.

---

## 3. Live demo script (≈3–4 minutes)

**Pre-flight checklist (before judges arrive):**
- [ ] Device powered, Wi-Fi up, LCD showing the clock.
- [ ] HuskyLens in **Face Recognition** mode, **your face enrolled as ID 1**.
- [ ] HuskyLens **Protocol Type = I²C** (the offline-match gotcha).
- [ ] Bridge worker running → dashboard shows the device **online**.
- [ ] Dashboard open on a phone, logged in, on the live patient.
- [ ] A test medication scheduled for "now" (or use the manual trigger).
- [ ] Fallback video queued.

**The narrative (speak while it runs):**
1. *"A real scheduled dose becomes due."* → LCD: **"Time for Pill! Approach
   Sensor."**
2. *"First — who's there?"* → approach → **"Scanning Face…"** → **"Hi ‹name›!
   Dispensing…"**. **Call out: biometric proof #1 — an unknown face is denied.**
3. *"The pill physically drops…"* → carousel turns → **IR confirms — proof #2.**
4. *"…and the load cell senses the cup lifted and returned — proof #3 it was
   actually taken, not tipped away."*
5. *"Seconds later it's on the caregiver's dashboard"* → refresh → dose shows
   **taken** with all three verification ticks.
6. **⭐ The wow:** *"Now watch the AI predict the future."* → open the **Risk
   Gauge** → *"It says this patient is high-risk for the evening dose — and tells
   us **why**: weekend evening, two recent late doses. The caregiver gets that
   alert **before** the miss. That's prevention, not just recording."*
7. *"And the assistant explains anything"* → ask Guardian AI *"How is ‹name›'s
   adherence this week?"* → grounded answer. Then ask off-topic (*"give me a nasi
   lemak recipe"*) → **it declines** → *"see — it stays scoped to healthcare.
   That's a responsible AI guardrail."*

---

## 4. Concept cheat-sheet — *understand it so you can defend it*

Quick, plain-language answers you can give confidently:

- **Sensor fusion** → combining several independent sensors so the conclusion is
  trustworthy even if one is noisy. *We use face + IR + load-cell.*
- **Edge AI** → running a neural network *on the device itself* (the HuskyLens),
  so face matching is fast, private, and works offline.
- **Class weighting / imbalanced data** → most doses are "taken", so a lazy model
  would always say "taken" and never warn. We **weight the rare 'missed' cases
  more** so the model actually learns them. *That's why we optimise recall, not
  raw accuracy.*
- **AUC** → a 0.5–1.0 score for how well a model separates two classes. Ours
  (~0.72) is a **useful early-warning signal**, not a diagnosis — and we say so.
- **Explainable AI (XAI)** → the model gives *reasons*, not just a number, so a
  human can trust and act on it.
- **Personalized / continual learning** → a separate model per patient that
  **retrains as new data arrives** — it knows *that* person better over time.
- **Grounding / RAG** → feeding the LLM the patient's *real* data at question time
  so it answers from facts instead of hallucinating.
- **Guardrail** → constraining the AI to its safe domain (healthcare) and refusing
  out-of-scope requests.
- **MQTT vs HTTP** → MQTT is real-time **publish/subscribe** for IoT: instant
  push, low power, auto offline detection (Last-Will), retained schedule. The
  industry standard (AWS IoT / Azure IoT Hub).

---

## 5. Q&A prep — likely judge questions

- **"What's actually new?"** → Proof-of-dose (3-sensor fusion) **+ predict-to-
  prevent** + three levels of AI, as one coherent medical system.
- **"Can't a photo fool the face scan?"** → Layered defence; IR + load still gate
  a logged "taken"; liveness detection is on the roadmap. (Honesty = credibility.)
- **"Why only ~0.72 AUC?"** → Deliberately **recall-tuned** to catch the costly
  misses; improves with real longitudinal data; it's an early-warning aid, not a
  diagnosis.
- **"Why MQTT not a web API?"** → Real-time push, low power, auto offline
  detection, retained schedule — the industrial IoT standard.
- **"Is patient data safe?"** → RLS in the DB; **admins can't see medical data**;
  service key server-only; TLS everywhere; **face stays on the device**.
- **"What does it cost / how do you earn?"** → ≈‹RM325› BOM, RM0 cloud; device +
  subscription + B2B to clinics; ROI from avoided admissions.
- **"Is it a real prototype?"** → Yes — working hardware, deployed cloud, live
  dashboard, end-to-end. Offer to demo again.
- **"What's next?"** → Clinic pilot → fleet → liveness → regulatory → IPR filing →
  manufacturing partner.

---

## 6. Final preparation checklist

- [ ] Fill every `‹CONFIRM›` (costs, competitions, IPR, names).
- [ ] Print the **cost table** and a **one-page architecture diagram** as a poster/handout.
- [ ] Memorise the 30-second pitch and the 3-sentence summary.
- [ ] Dry-run the live demo 3×; record the fallback video.
- [ ] Assign speaking roles and transitions.
- [ ] Pre-load the dashboard; confirm device online; charge everything.
- [ ] Prepare 2–3 confident sentences each on: novelty, usefulness, the
      predict→prevent loop, sustainability, and cost.
```
