"""
Guardian SMD — MQTT ↔ Supabase bridge worker
=============================================
A long-lived worker that connects to HiveMQ Cloud, ingests device telemetry,
writes it to Supabase, and pushes each device's medication schedule back down
as a retained MQTT message. Replaces the old FastAPI HTTP bridge.

This is NOT a web server — it holds a persistent MQTT connection, so it must
run on an always-on host (Railway, Fly.io, a Render *background worker*, or any
Docker host). See DEPLOY.md.

Topic tree (one branch per device): smd/<device_id>/<channel>
  device -> cloud :  heartbeat | dose | error | status (online / LWT offline)
  cloud  -> device:  schedule (retained) | cmd
"""

import json
import ssl
from datetime import datetime, timezone

import paho.mqtt.client as mqtt

from .config import settings
from .db import get_supabase

# Physical carousel size: one compartment per dose, advanced sequentially.
CAROUSEL_CAPACITY = 31

# Wildcard subscriptions so a single broker can serve many dispensers.
SUB_TOPICS = [
    ("smd/+/heartbeat", 0),
    ("smd/+/dose", 0),
    ("smd/+/error", 0),
    ("smd/+/status", 0),
]


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _device_id_from_topic(topic: str) -> str | None:
    parts = topic.split("/")
    return parts[1] if len(parts) >= 3 else None


# ---------------------------------------------------------------------------
# Schedule push (cloud -> device)
# ---------------------------------------------------------------------------
def publish_schedule(client: mqtt.Client, device_id: str) -> None:
    """Read the device's patient schedule from Supabase and publish it as a
    retained message, so the Pico receives it the instant it (re)connects."""
    sb = get_supabase()

    dev = (
        sb.table("devices")
        .select("patient_id")
        .eq("device_id", device_id)
        .maybe_single()
        .execute()
    )
    patient_id = dev.data["patient_id"] if dev and dev.data else None

    payload = {
        "patient_id": patient_id,
        "medications": [],
        "doses_done": 0,
        "carousel_capacity": CAROUSEL_CAPACITY,
        "server_time": _now_iso(),
    }

    if patient_id:
        meds = (
            sb.table("medications")
            .select("id, name, times, frequency, start_date, end_date")
            .eq("patient_id", patient_id)
            .eq("active", True)
            .execute()
        )
        medications = [
            {
                "id": m["id"],
                "name": m["name"],
                "times": m["times"] or [],
                "start_date": m["start_date"],
                "end_date": m["end_date"],
            }
            for m in (meds.data or [])
            if m["frequency"] != "as_needed" and (m["times"] or [])
        ]

        # Carousel pointer: each dispense consumes the next sequential slot.
        # Anchor the count at the earliest active regimen start so re-loading
        # the carousel for a fresh regimen effectively resets the position.
        anchor = min((m["start_date"] for m in medications), default=None)
        doses_done = 0
        if anchor:
            cnt = (
                sb.table("dose_events")
                .select("id", count="exact")
                .eq("patient_id", patient_id)
                .eq("event", "taken")
                .gte("occurred_at", f"{anchor}T00:00:00Z")
                .execute()
            )
            doses_done = cnt.count or 0

        payload["medications"] = medications
        payload["doses_done"] = doses_done

    client.publish(
        f"smd/{device_id}/schedule", json.dumps(payload), qos=1, retain=True
    )
    print(f"[schedule] -> {device_id}: {len(payload['medications'])} med(s)")


# ---------------------------------------------------------------------------
# Telemetry handlers (device -> cloud)
# ---------------------------------------------------------------------------
def handle_heartbeat(client: mqtt.Client, device_id: str, data: dict) -> None:
    sb = get_supabase()
    sb.table("devices").upsert(
        {
            "device_id": device_id,
            "rssi": data.get("rssi"),
            "battery": data.get("battery"),
            "firmware_version": data.get("firmware_version"),
            "uptime_seconds": data.get("uptime_seconds"),
            "status": "online",
            "last_heartbeat": _now_iso(),
        },
        on_conflict="device_id",
    ).execute()
    # Re-push the schedule on every heartbeat so phone edits reach the device
    # within one heartbeat interval (~30 s) without the device polling.
    publish_schedule(client, device_id)


def handle_dose(client: mqtt.Client, device_id: str, data: dict) -> None:
    sb = get_supabase()
    sb.table("dose_events").insert(
        {
            "patient_id": data["patient_id"],
            "medication_id": data.get("medication_id"),
            "device_id": device_id,
            "event": data["event"],
            "scheduled_for": data["scheduled_for"],
            "occurred_at": data["occurred_at"],
            "verified_face": data.get("verified_face", False),
            "verified_ir": data.get("verified_ir", False),
            "verified_load": data.get("verified_load", False),
            "confidence": data.get("confidence"),
            "remaining_stock": data.get("remaining_stock"),
        }
    ).execute()

    # Decrement inventory on a successful take.
    if data["event"] == "taken":
        current = (
            sb.table("inventory")
            .select("virtual_stock")
            .eq("patient_id", data["patient_id"])
            .maybe_single()
            .execute()
        )
        if current and current.data:
            sb.table("inventory").update(
                {
                    "virtual_stock": max(0, current.data["virtual_stock"] - 1),
                    "updated_at": _now_iso(),
                }
            ).eq("patient_id", data["patient_id"]).execute()

    print(f"[dose] {device_id}: {data['event']}")


def handle_error(client: mqtt.Client, device_id: str, data: dict) -> None:
    sb = get_supabase()
    sb.table("hardware_errors").insert(
        {
            "device_id": device_id,
            "severity": data.get("severity", "error"),
            "code": data.get("code"),
            "message": data.get("message", ""),
        }
    ).execute()
    if data.get("severity") in ("error", "critical"):
        sb.table("devices").update({"status": "error"}).eq(
            "device_id", device_id
        ).execute()
    print(f"[error] {device_id}: {data.get('code')}")


def handle_status(client: mqtt.Client, device_id: str, raw: str) -> None:
    """Presence: 'online' (on connect) or 'offline' (the device's Last-Will)."""
    status = raw.strip().lower()
    if status not in ("online", "offline"):
        return
    sb = get_supabase()
    sb.table("devices").update({"status": status}).eq(
        "device_id", device_id
    ).execute()
    print(f"[status] {device_id}: {status}")
    if status == "online":
        publish_schedule(client, device_id)


# ---------------------------------------------------------------------------
# MQTT plumbing
# ---------------------------------------------------------------------------
def on_connect(client, userdata, flags, rc):
    print(f"Connected to HiveMQ (rc={rc}). Subscribing…")
    for topic, qos in SUB_TOPICS:
        client.subscribe(topic, qos)


def on_message(client, userdata, msg):
    device_id = _device_id_from_topic(msg.topic)
    if not device_id:
        return
    channel = msg.topic.split("/")[-1]
    try:
        if channel == "status":
            handle_status(client, device_id, msg.payload.decode())
            return
        data = json.loads(msg.payload.decode() or "{}")
        if channel == "heartbeat":
            handle_heartbeat(client, device_id, data)
        elif channel == "dose":
            handle_dose(client, device_id, data)
        elif channel == "error":
            handle_error(client, device_id, data)
    except Exception as e:  # never let one bad message kill the worker
        print(f"[warn] handling {msg.topic}: {e}")


def build_client() -> mqtt.Client:
    client = mqtt.Client(client_id="guardian-bridge", protocol=mqtt.MQTTv311)
    client.username_pw_set(settings.mqtt_user, settings.mqtt_password)
    client.tls_set(tls_version=ssl.PROTOCOL_TLS_CLIENT)  # HiveMQ Cloud = TLS
    client.on_connect = on_connect
    client.on_message = on_message
    return client


def main() -> None:
    client = build_client()
    print(f"Connecting to {settings.mqtt_host}:{settings.mqtt_port} …")
    client.connect(settings.mqtt_host, settings.mqtt_port, keepalive=60)
    client.loop_forever()  # blocks; auto-reconnects if the link drops


if __name__ == "__main__":
    main()
