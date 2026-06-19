"""
Pipeline smoke test — pretend to be the Pico (no hardware needed).

Run this in a SECOND terminal while the bridge (`python -m app.main`) runs in
the first. It publishes a heartbeat to HiveMQ; the bridge should write your
device into Supabase and publish your medication schedule back, which this
script prints.

Proves the whole chain end to end:
    here -> HiveMQ -> bridge -> Supabase -> HiveMQ -> here
"""
import json
import ssl
import time

import paho.mqtt.client as mqtt

from app.config import settings

DEVICE_ID = "SMD-PICO-001"
SCHEDULE_TOPIC = f"smd/{DEVICE_ID}/schedule"


def on_connect(client, userdata, flags, rc):
    print(f"[test] connected to HiveMQ (rc={rc})")
    client.subscribe(SCHEDULE_TOPIC, qos=1)
    # Announce online + send one heartbeat, exactly like the real firmware.
    client.publish(f"smd/{DEVICE_ID}/status", "online", retain=True)
    client.publish(
        f"smd/{DEVICE_ID}/heartbeat",
        json.dumps(
            {
                "device_id": DEVICE_ID,
                "rssi": -55,
                "battery": 95,
                "firmware_version": "test-harness",
                "uptime_seconds": 1,
            }
        ),
    )
    print("[test] published status=online + heartbeat")
    print("[test] waiting for the bridge to push the schedule back…")


def on_message(client, userdata, msg):
    print(f"\n[test] <- {msg.topic}")
    try:
        print(json.dumps(json.loads(msg.payload.decode()), indent=2))
    except Exception:
        print(msg.payload.decode())


client = mqtt.Client(client_id="pico-test-harness", protocol=mqtt.MQTTv311)
client.username_pw_set(settings.mqtt_user, settings.mqtt_password)
client.tls_set(tls_version=ssl.PROTOCOL_TLS_CLIENT)
client.on_connect = on_connect
client.on_message = on_message
client.connect(settings.mqtt_host, settings.mqtt_port, keepalive=60)
client.loop_start()
time.sleep(6)
client.loop_stop()
print("\n[test] done.")
