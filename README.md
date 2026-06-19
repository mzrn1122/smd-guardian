# Guardian — Smart Medicine Dispenser

A futuristic, nurturing healthcare monitoring web app for caregivers. Pairs with a Raspberry Pi Pico 2 W dispenser for triple-check verified medication adherence.

> **Stack:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind · shadcn primitives · Supabase (Postgres + Auth + Realtime) · FastAPI (Pico 2 bridge) · MicroPython firmware

---

## Architecture

```
┌───────────────────────────────┐         ┌──────────────────────────────┐
│  Next.js (Vercel / self-host) │         │  FastAPI (Pico 2 bridge)     │
│  ─────────────────────────    │         │  ──────────────────────      │
│  • App Router pages (View)    │         │  • /v1/devices/heartbeat     │
│  • /api/* routes (Controller) │         │  • /v1/devices/dose-log      │
│  • Services + Models          │         │  • /v1/devices/errors        │
│  • Supabase SSR auth          │         │  • HMAC-signed bodies        │
└──────────────┬────────────────┘         └──────────────┬───────────────┘
               │                                         │
               │           ┌──────────────────┐          │
               └──────────▶│    Supabase      │◀─────────┘
                           │  Postgres + RLS  │
                           │  Realtime + Auth │
                           └──────────────────┘
                                    ▲
                                    │ (Realtime subscriptions)
                                    │
                           ┌────────┴──────────┐
                           │  Pico 2 W (HW)    │
                           │  Face ID + IR +   │
                           │  Load cell        │
                           └───────────────────┘
```

**MVC mapping inside `src/`:**

| Layer       | Folder              | Purpose                                            |
| ----------- | ------------------- | -------------------------------------------------- |
| Model       | `src/models/`       | Zod schemas, TypeScript types, validation rules    |
| View        | `src/app/`          | Next.js pages, layouts, components                 |
| Controller  | `src/controllers/`  | Request orchestration: auth check → validate → service |
| Service     | `src/services/`     | Supabase data access, business logic               |
| Route entry | `src/app/api/`      | Thin handlers that delegate to controllers         |

---

## Quick Start

### 1. Supabase
1. Create a project at [supabase.com](https://supabase.com).
2. Open SQL editor → paste `supabase/schema.sql` → run.
3. Copy the URL, anon key, and service role key.

### 2. Next.js frontend
```bash
cp .env.example .env.local
# fill NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
#      SUPABASE_SERVICE_ROLE_KEY, DEVICE_SHARED_SECRET (generate: openssl rand -hex 32)

npm install
npm run dev
# → http://localhost:3000
```

Sign up at `/login` → auto-redirected to `/dashboard` after Supabase email confirmation.

### 3. FastAPI Pico bridge
```bash
cd backend-pico
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
# fill SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DEVICE_SHARED_SECRET
# (DEVICE_SHARED_SECRET must MATCH the one in the Next.js .env.local)

uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
# → http://localhost:8000/health
```

### 4. Raspberry Pi Pico 2 W
1. Flash MicroPython firmware.
2. Edit `backend-pico/firmware/main.py`:
   - `WIFI_SSID`, `WIFI_PASS`
   - `API_URL = "http://<your-laptop-ip>:8000"` (or your deployed FastAPI URL)
   - `DEVICE_SECRET` (same hex string)
   - `DEVICE_ID` (e.g. `SMD-PICO-001`)
3. Copy `main.py` to the Pico.
4. Reboot — heartbeats start flowing.

---

## Theme System

Tokens live in `src/app/globals.css` under `:root` (light) and `.dark` (dark). Toggle component is at `src/components/theme-toggle.tsx` using `next-themes`. Default theme is dark to match the Guardian aesthetic — the cyan accent (`--guardian-cyan`) stays consistent across both modes for brand recognition.

---

## API Reference

### Authenticated (caregiver session)
| Method | Path             | Body          | Description           |
| ------ | ---------------- | ------------- | --------------------- |
| GET    | `/api/patients`  | —             | List caregiver's patients |
| POST   | `/api/patients`  | PatientCreate | Register new patient  |

### Device (HMAC-signed)
| Method | Path                          | Description            |
| ------ | ----------------------------- | ---------------------- |
| POST   | `/api/log-dose`               | Triple-check dose event |
| POST   | `/api/devices/heartbeat`      | Device uptime ping     |
| GET    | `/api/devices`                | List all devices (admin) |

Devices must include header `X-Device-Signature: <hex_hmac_sha256(secret, raw_body)>`.

The **same endpoints** are mirrored on FastAPI under `/v1/devices/*` — the Pico can send to either; pick FastAPI for production resilience or if you want the Python ecosystem (e.g. ML preprocessing) closer to the device.

---

## Project Layout

```
smd-guardian/
├── src/
│   ├── app/                       # Next.js App Router (View)
│   │   ├── api/                   # Route handlers (thin)
│   │   │   ├── patients/route.ts
│   │   │   ├── log-dose/route.ts
│   │   │   └── devices/
│   │   ├── dashboard/             # Authenticated area
│   │   │   ├── layout.tsx         # Sidebar + topbar shell
│   │   │   ├── page.tsx           # Live monitoring + calendar
│   │   │   ├── medications/
│   │   │   ├── appointments/
│   │   │   ├── insights/          # Forensic timeline
│   │   │   ├── settings/
│   │   │   └── patients/new/      # 3-step registration wizard
│   │   ├── login/page.tsx         # Guardian login (DNA helix)
│   │   ├── layout.tsx             # Fonts + theme provider
│   │   ├── globals.css            # Theme tokens
│   │   └── page.tsx               # Root redirect
│   ├── components/
│   │   ├── ui/                    # shadcn-style primitives
│   │   ├── dashboard/             # Sidebar, topbar, cards
│   │   ├── theme-provider.tsx
│   │   └── theme-toggle.tsx
│   ├── controllers/               # Request orchestration
│   ├── services/                  # Data access (Supabase)
│   ├── models/                    # Zod schemas + types
│   ├── lib/
│   │   ├── supabase/              # client/server/service clients
│   │   ├── auth/device.ts         # HMAC verifier
│   │   └── utils.ts
│   └── middleware.ts              # Auth refresh + route guards
├── supabase/schema.sql            # Full Postgres schema + RLS
├── backend-pico/                  # FastAPI device bridge
│   ├── app/
│   │   ├── main.py                # Endpoints
│   │   ├── auth.py                # HMAC verifier
│   │   ├── schemas.py             # Pydantic models
│   │   ├── db.py                  # Supabase service client
│   │   └── config.py
│   ├── firmware/main.py           # MicroPython for Pico 2 W
│   └── requirements.txt
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── next.config.mjs
```

---

## Security Notes

- **RLS everywhere.** Caregivers see only their own patients. **Admins have NO access to patient medical data** — they get hardware telemetry through sanitised `SECURITY DEFINER` functions (no device→patient linkage) and aggregate counts only. This strict division of duties is enforced in the database, not just the UI. See `supabase/schema.sql` + `supabase/migration-admin-rbac.sql`.
- **Service-role key** is server-side only (never `NEXT_PUBLIC_*`). Used for device ingestion that bypasses RLS.
- **HMAC-signed device requests.** Devices share a secret with the server; no per-device cert needed for v1. Rotate `DEVICE_SHARED_SECRET` together on server + firmware.
- **Middleware** at `src/middleware.ts` refreshes Supabase sessions and guards `/dashboard/*`.

---

## What's Next

1. **Wire mock data → live Supabase queries** in dashboard cards (`AdherenceCalendar`, `LiveClock` next-dose, etc.). Patterns are in services — call them from server components.
2. **Realtime subscriptions** — subscribe to `dose_events` in the Insights timeline so new dispenses appear without refresh.
3. ~~Admin fleet view at `/admin`~~ ✅ **Done** — role-gated hardware console at `/admin` (Fleet Overview, Devices, Errors, Audit Log). Run `supabase/migration-admin-rbac.sql`, then promote a user: `update public.profiles set role='admin' where email='…';`
4. **MQTT broker** in `backend-pico` for true server → device commands (the `/v1/devices/command` endpoint is stubbed).
5. **PDF reports** — port the existing `jsPDF` logic into a server action.
