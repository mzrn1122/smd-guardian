# Deployment — SMD Guardian

Four pieces, deployed in this order: **Supabase → Vercel (web app) → HiveMQ
Cloud → MQTT bridge worker → Pico firmware**.

## 0. Accounts you'll need

- [Supabase](https://supabase.com) — database + auth
- [Vercel](https://vercel.com) — hosts the Next.js web app
- [HiveMQ Cloud](https://www.hivemq.com/cloud/) — MQTT broker (free tier is TLS-only, port 8883)
- An always-on host for the bridge worker (Railway, Fly.io, a Render **background worker**, or any Docker host)

---

## 1. Supabase

1. Create a project.
2. SQL Editor → run `supabase/schema.sql` (fresh, complete schema with RLS).
   - For an already-provisioned database, apply the incremental
     `supabase/migration-*.sql` files instead.
3. From **Project Settings → API**, copy: Project URL, `anon` key, `service_role` key.
4. Promote your admin account after first sign-in:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```

---

## 2. Web app (Vercel)

Set these environment variables in the Vercel project (Production + Preview):

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key (server-only) |
| `GEMINI_API_KEY` | Google AI Studio key |
| `GEMINI_MODEL` | e.g. `gemini-2.0-flash` (set explicitly — the default differs by tier) |

Deploy:

```bash
# from the repo root
vercel --prod            # direct CLI deploy of the working tree
# or push to the connected branch for a git-triggered build
git push origin main
```

Local dev: `cp .env.example .env.local`, fill the same keys, then
`npm install && npm run dev` → http://localhost:3000.

---

## 3. HiveMQ Cloud (broker)

1. Create a free **Serverless** cluster.
2. **Connection details** → note the host and port `8883`.
3. **Access Management** → create a username/password for the bridge and the
   devices.

---

## 4. MQTT ↔ Supabase bridge worker

The bridge (`backend-pico/app/`) is a **long-lived worker**, not a web server —
it holds a persistent MQTT connection, so it must run somewhere always-on.

```bash
cd backend-pico
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env
```

Fill `.env`:

| Variable | Value |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key |
| `MQTT_HOST` | HiveMQ cluster host |
| `MQTT_PORT` | `8883` |
| `MQTT_USER` / `MQTT_PASSWORD` | HiveMQ credentials |

Run it:

```bash
python -m app.main
```

**Deploy target:** any always-on host. A `Dockerfile` is included — point
Railway / Fly.io / a Render background worker at it, or run the container on any
Docker host. Confirm it stays connected (it logs each subscription and ingest).

---

## 5. Raspberry Pi Pico 2 W (firmware)

1. Flash MicroPython onto the Pico 2 W.
2. Edit `backend-pico/firmware/main.py`:
   - `WIFI_SSID`, `WIFI_PASS`
   - `MQTT_HOST`, `MQTT_PORT` (`8883`), `MQTT_USER`, `MQTT_PASS` (HiveMQ)
   - `DEVICE_ID` (e.g. `SMD-PICO-001`) — must match the `devices` row in Supabase
3. Copy `main.py` (plus the LCD/NeoPixel driver deps) to the Pico.
4. Reboot. It auto-runs, connects to Wi-Fi + HiveMQ, and starts publishing
   heartbeats; the retained schedule arrives the moment it subscribes.

---

## Verify the full path

1. Bridge logs show `MQTT connected` + subscriptions.
2. Pico boots → a `devices` heartbeat row updates in Supabase within ~30 s.
3. Trigger a dose → a `dose_events` row appears → the caregiver dashboard
   reflects it within seconds.

## Notes

- Env vars must be set in **each** environment separately (Vercel, the bridge
  host, and the firmware constants) — they are not shared.
- The service-role key is server-only. Never expose it to the browser or commit
  it; the web client uses the anon key under RLS.
