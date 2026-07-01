# Architecture — SMD Guardian

Smart Medicine Dispenser: a caregiver web app + a Raspberry Pi Pico 2 W
dispenser that performs multi-layer verified medication adherence, with a
predictive risk engine and an admin fleet console.

## Stack

| Tier | Technology |
| --- | --- |
| Web app | Next.js 15 (App Router), React 19, TypeScript (strict), Tailwind, shadcn/Radix — deployed on Vercel |
| Data + auth | Supabase (Postgres, Auth, Row-Level Security, Realtime) |
| Device bridge | Python MQTT ↔ Supabase worker (paho-mqtt + supabase), on an always-on host |
| Broker | HiveMQ Cloud (MQTT over TLS, port 8883) |
| Firmware | MicroPython on Raspberry Pi Pico 2 W (RP2350) |
| ML | TensorFlow.js adherence-risk model (served in-process by the API) |
| AI | Google Gemini (copilot, doctor report, fleet triage) |

## System overview

```
   Pico 2 W (MicroPython)                 HiveMQ Cloud                Supabase
 ┌───────────────────────┐   MQTT/TLS   ┌──────────────┐          ┌────────────────┐
 │ HuskyLens face ID      │ ───────────▶ │  smd/<id>/*  │          │ Postgres + RLS │
 │ HX711 load cell        │  heartbeat   │  topic tree  │◀────────▶│ Auth + Realtime│
 │ 31-slot carousel       │  dose/error  └──────┬───────┘  bridge  └───────┬────────┘
 │ IR drop, RTC, buzzer   │  status             │  worker           ▲       │
 └───────────────────────┘  ◀── schedule ───────┘                  │       │
        ▲  retained schedule + cmd                                 │       │
        │                                                          │       ▼
        │                                    ┌─────────────────────┴──────────────┐
        └──────── medication schedule ◀──────│  Next.js on Vercel                  │
                                             │  Caregiver dashboard + Admin console │
                                             │  ML risk API · Gemini AI routes      │
                                             └──────────────────────────────────────┘
```

- **Device → cloud:** the Pico publishes `heartbeat`, `dose`, `error`, and
  `status` (with an MQTT Last-Will for offline) to `smd/<device_id>/<channel>`.
- **Bridge worker** (`backend-pico/app/`) subscribes with wildcards
  (`smd/+/dose`, …), writes each event to Supabase, and publishes each device's
  medication schedule back down as a **retained** message so a Pico gets its
  schedule the instant it reconnects.
- **Web app** reads/writes Supabase directly (SSR auth) and never talks to the
  broker; the bridge is the only MQTT client on the server side.

## Web app — layered (MVC-style) structure

```
route handler (thin)  →  controller (auth + validation)  →  service (data access)  →  model (Zod)
```

| Layer | Folder | Responsibility |
| --- | --- | --- |
| Model | `src/models/` | Zod schemas + TypeScript types; runtime validation at every boundary |
| View | `src/app/`, `src/components/` | App Router pages/layouts; components grouped by domain over a `ui/` primitives layer |
| Controller | `src/controllers/` | Per-request orchestration: auth check → `safeParse` → call service |
| Service | `src/services/` | Supabase queries and business logic |
| Route entry | `src/app/api/*` | Thin handlers that delegate to controllers |
| Cross-cutting | `src/lib/{ml,ai,supabase,auth,admin}` | ML, AI, Supabase clients, auth helpers, admin utilities |

React Server Components read Supabase directly for fast first paint; all
mutations go through the controller → service path.

## Data flow — one dose

1. A dose comes due. The Pico authenticates the patient (HuskyLens face ID),
   dispenses one compartment, and confirms the pill dropped (IR beam-break or a
   load-cell mass bump).
2. It confirms consumption: the cup is **lifted** (weight drop ≥ threshold) and
   **returned** (weight recovers), with the drink motion recorded as a bonus
   signal when the camera sees it.
3. The Pico publishes a `dose` event (`taken` / `missed` / `skipped`, with the
   per-layer verification flags and a capped confidence).
4. The bridge worker writes it to `dose_events` in Supabase.
5. The caregiver dashboard reflects it within seconds (server components +
   a transition-based live refresh), and the ML risk engine + calendar update.

## Predict → prevent

`src/lib/ml/` trains a per-patient TensorFlow.js classifier on eight temporal
adherence features (time of day, weekday/weekend, taken/missed streaks,
punctuality, 7-day adherence, doses today). `src/lib/ml/risk-service.ts` caches
the model and scores the next dose's miss-risk; a high score drives a proactive
caregiver alert. Model quality is measured on a held-out split via
`scripts/eval-model.ts` (AUC + missed-class precision/recall vs a baseline).

## AI layer (Gemini)

- **Copilot** (`/api/ai/chat`) — grounded on a de-identified patient context
  (`src/lib/ai/patient-context.ts`) that includes a 14-day per-day breakdown.
- **Doctor report** (`/api/ai/report`) — structured summary for clinicians.
- **Fleet triage** (`/api/admin/triage`) — a deterministic risk score routes
  each flagged device to a specialist prompt over **hardware-only** telemetry.

## Security & privacy

- **Row-Level Security** on every table: a caregiver sees only their own
  patients' data.
- **Admin data-minimisation:** admins run the fleet/hardware console but have
  **no access to patient medical data** — they read sanitised aggregates and
  `SECURITY DEFINER` functions with no device→patient linkage.
- The Supabase **service-role key** is used only server-side (API routes and the
  bridge worker); the browser only ever uses the anon key under RLS.

## Admin fleet console (`/admin`)

Fleet overview, device controls, interactive trends (recharts), AI triage,
hardware errors, **technician dispatch** (route the nearest responder to a
fault), and an audit log of privileged actions.

## Repository map

```
src/
  app/            App Router pages + /api routes (thin handlers)
  components/     UI, grouped by domain (dashboard, admin, auth, …) + ui/ primitives
  controllers/    Request orchestration (auth → validate → service)
  services/       Supabase data access
  models/         Zod schemas + types
  lib/            ml/ · ai/ · supabase/ · auth/ · admin/
  data/           adherence-training.json (synthetic training set)
supabase/         schema.sql (fresh install) + incremental migration-*.sql
backend-pico/
  app/            MQTT ↔ Supabase bridge worker
  firmware/       MicroPython for the Pico 2 W
scripts/          eval-model.ts + demo-data SQL + data generator
```
