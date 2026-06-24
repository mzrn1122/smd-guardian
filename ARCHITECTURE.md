# SMD Guardian — System Architecture

Smart Medicine Dispenser (SMD) Guardian is a standalone IoT medical device: an
autonomous pill dispenser that decides *when* to dispense from a cloud schedule,
verifies the patient with multiple sensors, and reports every dose to a web
dashboard — with **no laptop in the loop**.

This document describes the system **from the lowest layer (physical hardware)
up to the highest (the deployed dashboard the caregiver opens on a phone).**

---

## Layered overview (bottom → top)

```
 L7  User          📱 Caregiver / nurse, on a smartphone browser
 L6  Presentation  Next.js dashboard            ── deployed on Vercel
 L5  Data          Supabase (PostgreSQL + API)  ── managed cloud
 L4  Integration   MQTT⇄Supabase bridge worker  ── deployed on Railway
 L3  Messaging     HiveMQ Cloud (MQTT broker)   ── managed cloud
 L2  Transport     Wi-Fi + MQTT over TLS (8883)
 L1  Firmware      MicroPython main.py on the Pico (autonomous logic)
 L0  Hardware      Pico 2 W + sensors + actuators (the physical dispenser)
```

Rule of thumb to remember:
> **The device speaks MQTT at the edge; the cloud speaks HTTPS to the database.**

---

## L0 — Physical hardware (lowest layer)

The dispenser is built around a **Raspberry Pi Pico 2 W** microcontroller.

| Component | Pins | Role |
|---|---|---|
| HuskyLens AI camera | I2C1 (GP6/7) | Face recognition (auth) + object tracking (cup motion) |
| 28BYJ-48 stepper | GP10–13 | Drives the **31-compartment carousel**, one slot per dose |
| HX711 load cell | GP16/17 | Weighs the cup — detects lift and return |
| IR sensor | GP15 | Confirms a pill physically dropped |
| Ultrasonic | GP2/3 | Detects the patient approaching |
| 20×4 LCD | I2C0 (GP4/5) | Status / instructions |
| Buzzer | GP18 | Alerts |
| DS3231 RTC | SoftI2C (GP0/1) | Battery-backed clock — correct time even offline |

Power is plain 5V (USB charger / power bank). On power-up the device runs on its
own — see L1.

---

## L1 — Firmware logic (MicroPython on the Pico)

File: `backend-pico/firmware/main.py`

**Why it's standalone:** MicroPython automatically runs the file named `main.py`
on every power-up. Because the program lives in the Pico's flash, the device
needs no computer — unplug from Thonny, apply 5V, and it boots and runs.

What the firmware does:
- **Boot & time** — seeds the clock from the DS3231 instantly, then refines via
  NTP when Wi-Fi is up (and writes the accurate time back to the DS3231).
- **Autonomous scheduling** — every second it compares the current time against
  the medication schedule and decides, by itself, when a dose is due.
- **Dose verification state machine** (`attempt_dose`): approach → face auth →
  dispense → IR pill-drop → cup lift → hand-to-mouth motion → cup return.
- **Reporting** — publishes the result (taken / missed / skipped) plus heartbeat
  and error telemetry.

The brain is **on the device**. The cloud only supplies the schedule and stores
the results — so the dispenser keeps working even if the network blips.

---

## L2 — Transport (Wi-Fi + MQTT over TLS)

The Pico joins Wi-Fi, then opens a **persistent MQTT connection** to the broker
over **TLS on port 8883**, authenticated with a username/password.

It uses a per-device topic tree (`smd/<DEVICE_ID>/…`, e.g. `SMD-PICO-001`):

| Direction | Topic | Payload |
|---|---|---|
| device → cloud | `smd/<id>/heartbeat` | RSSI, battery, uptime, firmware |
| device → cloud | `smd/<id>/dose` | dose result + verification flags |
| device → cloud | `smd/<id>/error` | hardware fault reports |
| device → cloud | `smd/<id>/status` | `online` / `offline` (Last-Will) |
| cloud → device | `smd/<id>/schedule` | meds + times (**retained**) |
| cloud → device | `smd/<id>/cmd` | optional manual commands |

Key MQTT features used:
- **Retained schedule** — the device gets its schedule the instant it connects.
- **Last-Will (LWT)** — if the device drops, the broker auto-marks it `offline`.
- **Push, not poll** — schedule changes arrive in real time; no periodic HTTP.

---

## L3 — Messaging (HiveMQ Cloud)

A managed **MQTT broker** (HiveMQ Cloud, free tier, TLS-only). It does not store
business data — it **relays** messages between the device and the bridge worker,
holds the retained schedule, and tracks presence. Being always-on managed cloud,
it removes any cold-start/latency problems.

---

## L4 — Integration (MQTT ⇄ Supabase bridge worker)

Folder: `backend-pico/app/` · Entry point: `python -m app.main`

A small, long-lived **worker** (Python + `paho-mqtt`) that is the glue between
the messaging layer and the database:

- **Subscribes** to all `smd/+/heartbeat|dose|error|status` topics →
  writes them into Supabase (devices, dose_events, inventory, hardware_errors).
- **Publishes** the schedule: reads the patient's active medications from
  Supabase and pushes them (retained) to `smd/<id>/schedule` on each heartbeat.

**Deployment:** containerised (`Dockerfile`) and hosted on **Railway** with the
service **Root Directory = `backend-pico`**. Config comes from environment
variables (Supabase URL/key, MQTT host/credentials). It must stay always-on, so
it runs as a worker, not a sleeping web service.

---

## L5 — Data (Supabase)

Managed PostgreSQL with an auto-generated API. Single source of truth. Main
tables: `patients`, `devices`, `medications`, `dose_events`, `inventory`,
`hardware_errors`, `appointments`. The bridge worker uses the **service-role**
key (server-side only); the dashboard uses the public anon key with row-level
security.

---

## L6 — Presentation (Next.js dashboard)

The caregiver-facing web app (Next.js / React). It reads and writes Supabase
directly — set medications & times, link a device to a patient, and view dose
history, adherence, device status, and hardware errors. **Deployed on Vercel.**

It never talks to the device directly: it writes the schedule to Supabase, the
worker pushes it to the Pico; the Pico's results flow back through the worker
into Supabase, which the dashboard displays.

---

## L7 — User (highest layer)

A caregiver or nurse opens the Vercel URL in a **smartphone browser** — no app
install, no laptop. This is the only human touch-point for configuration and
monitoring.

---

## End-to-end data flows

**Setting a schedule (top → down):**
```
Caregiver (phone) → Dashboard (Vercel) → Supabase
   → Bridge worker (Railway) publishes retained schedule → HiveMQ → Pico
```

**Dispensing & logging a dose (bottom → up):**
```
Pico decides a dose is due → verifies (face/IR/load/motion) → publishes "dose"
   → HiveMQ → Bridge worker (Railway) → Supabase → Dashboard shows it
```

---

## Protocol on each hop

| Hop | Protocol |
|---|---|
| Pico ↔ HiveMQ | MQTT over TLS (8883) |
| Bridge worker ↔ HiveMQ | MQTT over TLS (8883) |
| Bridge worker ↔ Supabase | HTTPS (Supabase API) |
| Dashboard ↔ Supabase | HTTPS |
| Phone ↔ Dashboard | HTTPS (browser) |

---

## Where each piece is deployed

| Layer | Component | Hosted on |
|---|---|---|
| L0–L2 | Pico firmware | The physical device (flash) |
| L3 | MQTT broker | HiveMQ Cloud |
| L4 | Bridge worker | Railway (Docker worker) |
| L5 | Database | Supabase |
| L6 | Dashboard | Vercel |

---

## What changed: HTTP → MQTT

| | Previous (HTTP) | Current (MQTT) |
|---|---|---|
| Device ↔ cloud | Pico HTTP-POST polling every few seconds | Persistent MQTT connection (push) |
| The bridge | FastAPI web server (Render) | MQTT worker (Railway) |
| Schedule delivery | Device asks repeatedly | Cloud pushes instantly (retained) |
| Offline detection | Wait for a missed request | Broker Last-Will, immediate |
| Industry alignment | Custom REST | Standard IoT pub/sub (AWS IoT / Azure IoT Hub use MQTT) |

The migration moved the device onto the **publish/subscribe** model real IoT
fleets use: lower latency, real-time push, automatic presence — while keeping the
device's autonomous "brain" exactly where it was.
