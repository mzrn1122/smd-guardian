# Guardian SMD — MQTT deployment

The dispenser is now **standalone over MQTT**. No laptop, no HTTP bridge.

```
 Pico 2 W ──MQTT/TLS:8883──► HiveMQ Cloud ──► bridge worker ──► Supabase
                                                                    ▲
 Smartphone ──browser──► Next.js dashboard (Vercel) ─────────────────┘
```

Three always-on pieces: **HiveMQ Cloud** (broker), the **bridge worker** in
`app/` (this folder), and **Supabase** (database). The dashboard stays on Vercel.

---

## 1. HiveMQ Cloud (2 minutes)

1. Sign up at HiveMQ Cloud and create a **Free Cluster**.
2. **Access Management → Add credentials** — create a username/password
   (e.g. `pico_user` / a strong password). Create one for the **device** and,
   ideally, a second for the **bridge**.
3. Copy the **Cluster URL** (looks like `xxxxxxxx.s1.eu.hivemq.cloud`). The free
   tier is **TLS only on port 8883**.

## 2. The Pico firmware (`firmware/main.py`)

Open in Thonny with the Pico connected, then:

1. **Tools → Manage Packages → search `umqtt.simple` → Install** (onto the Pico).
2. Edit the CONFIG block at the top of `firmware/main.py`:
   - `WIFI_SSID` / `WIFI_PASS`
   - `MQTT_HOST` = your cluster URL (no `https://`)
   - `MQTT_USER` / `MQTT_PASS` = the HiveMQ credentials
   - `DEVICE_ID` if you have more than one dispenser
3. Save as `main.py` on the Pico. It auto-runs on power-up — fully standalone.

The Pico subscribes to its **retained** `smd/<DEVICE_ID>/schedule` topic, so it
gets the medication schedule the instant it connects, and publishes
`heartbeat` / `dose` / `error`. A **Last-Will** marks it `offline` if it drops.

## 3. The bridge worker (`app/`)

It subscribes to device telemetry, writes Supabase, and re-publishes the
schedule (retained) on every heartbeat. It must stay connected 24/7, so run it
as a **worker**, not a sleeping web service.

**Local test**

```bash
cd backend-pico
cp .env.example .env          # then fill in real values
pip install -r requirements.txt
python -m app.main
```

**Host it (pick one):**
- **Railway / Fly.io** — free allowance, simplest for a worker.
- **Render** — use a **Background Worker** (not a Web Service; those sleep).
- Any Docker host — the `Dockerfile` runs `python -m app.main`.

Set these env vars on the host (from `.env.example`):
`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `MQTT_HOST`, `MQTT_PORT`,
`MQTT_USER`, `MQTT_PASSWORD`.

## 4. Optional: manual control from the dashboard

Publish to `smd/<DEVICE_ID>/cmd` to override at the booth:

```json
{ "command": "DISPENSE" }        // test-spin one slot
{ "command": "RE_ZERO" }         // re-zero the carousel to slot 0
{ "command": "REMOTE_RESET" }    // reboot the device
```

The device stays autonomous — these are just conveniences.

---

### Security note
TLS + per-credential auth replaces the old HMAC signing. The Pico currently
skips certificate **pinning** (`CERT_NONE`) for simplicity; for production, load
HiveMQ's CA in `_ssl_context()` and set `verify_mode = ssl.CERT_REQUIRED`.
Keep `SUPABASE_SERVICE_ROLE_KEY` only on the bridge host, never on the device.
