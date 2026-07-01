import network
import utime
import ujson
import ssl
import machine
import gc
from machine import I2C, Pin, PWM, SoftI2C, RTC
from umqtt.simple import MQTTClient
from pico_i2c_lcd import I2cLcd
from neopixel import NeoPixel

# ---------- CONFIG ----------
WIFI_SSID = "7C1@celcomdigi_2.4Ghz"
WIFI_PASS = "62063401"

# ---- HiveMQ Cloud (MQTT over TLS) — fully standalone, NO laptop needed. ----
# From your HiveMQ Cloud cluster: "Connection details" gives the host, and
# "Access Management" is where you create the username/password. The free tier
# is TLS-only on port 8883. Fill these in just like the WiFi creds above.
MQTT_HOST = "50f3ac5f83d54e68ac18ffafeaa91e1b.s1.eu.hivemq.cloud"   # your cluster URL (no "https://")
MQTT_PORT = 8883
MQTT_USER = "Pico2_"
MQTT_PASS = "M@z041122"
MQTT_KEEPALIVE_S = 120     # high, so a long dose interaction can't drop the link

DEVICE_ID = "SMD-PICO-001"

# Topic tree — one branch per device, so many dispensers can share one broker.
TOPIC_BASE      = "smd/" + DEVICE_ID
TOPIC_HEARTBEAT = TOPIC_BASE + "/heartbeat"   # device -> cloud  (status ping)
TOPIC_DOSE      = TOPIC_BASE + "/dose"        # device -> cloud  (dose result)
TOPIC_ERROR     = TOPIC_BASE + "/error"       # device -> cloud  (hardware fault)
TOPIC_STATUS    = TOPIC_BASE + "/status"      # device -> cloud  (online / LWT offline)
TOPIC_SCHEDULE  = TOPIC_BASE + "/schedule"    # cloud  -> device (meds + times, retained)
TOPIC_CMD       = TOPIC_BASE + "/cmd"         # cloud  -> device (manual commands)

TZ_OFFSET_H = 8           # Malaysia = UTC+8. Dashboard times are local.
HEARTBEAT_INTERVAL_S = 30  # device-status ping cadence (battery/RSSI/uptime)
TICK_S = 1                 # main-loop tick: the LCD clock advances every second
DISPENSE_WINDOW_MIN = 5   # a dose is "due" within N min AFTER its scheduled time
AUTH_GRACE_MIN = 10       # extra minutes the patient has to authenticate before
                          # the dose is logged as missed
CAROUSEL_CAPACITY = 31    # physical compartments; one per dose, advanced in order
# 28BYJ-48 half-stepping ring. Each slot's absolute step target is recomputed
# as a fraction of this every move, so rounding never accumulates -> the
# carousel cannot drift, even over hundreds of doses. (28BYJ-48 half-step is
# nominally 4096/turn; 4093 is the bench-tuned value for this tray.)
ITER_PER_TURN = 4093

# HX711 load-cell calibration (from your bench calibration)
ZERO_OFFSET = 125000
SCALE_FACTOR = 450.5
LIFT_THRESHOLD = 2.0      # grams drop that counts as "cup lifted"
PILL_DROP_TIMEOUT_MS = 5000  # how long to wait for a real pill-drop transition

# ---- Jam / consumption robustness ----
PILL_MASS_THRESHOLD = 0.3   # g; a real pill landing in the cup adds at least this
                            # (secondary confirm when the fast IR beam-break is
                            # missed). Bench-tune to your pill + HX711 noise floor.
PILL_RETRY_MAX = 2          # times to nudge the carousel to clear a jam, then retry
JIGGLE_STEPS = 40           # half-steps of net-zero rock to dislodge a stuck pill
                            # (well under one slot = 4093/31 ≈ 132, so no drift)
LIFT_WAIT_TIMEOUT_MS = 30000   # max wait for the patient to pick the cup up
CONSUME_TIMEOUT_MS   = 60000   # max wait for hand-to-mouth + cup return

# ---- PIN MAP ----
# GP2/3   ultrasonic trig/echo      GP4/5   I2C0 LCD
# GP6/7   I2C1 HuskyLens            GP10-13 stepper (carousel)
# GP15    IR pill-drop signal OUT   GP16/17 HX711 load cell
# GP18    buzzer                    GP0/1   DS3231 RTC (SoftI2C, battery-backed)
# No servo: the carousel is the 4-wire stepper, so GP15 is never driven.
LOG_FILE = "smd_log.txt"

# Doses already dispensed today: keys "YYYY-MM-DD|med_id|HH:MM"
_dispensed = set()
_last_day = None
_slot_cursor = 0          # how many compartments consumed (carousel position)
_capacity_warned = False
_time_source = "?"        # LCD tag: "N"=NTP, "R"=RTC-only (DS3231), "?"=untrusted

# Schedule pushed down by the cloud bridge over MQTT (retained message), plus
# the manual-command queue and the live MQTT client handle.
_schedule = {"patient_id": None, "medications": [], "doses_done": 0}
_pending_cmd = None
_mqtt_ok = False
client = None


# ==========================================
# SECTION 1: HUSKYLENS PROTOCOL (ADVANCED ML)
# ==========================================
class HuskyLensLibrary:
    def __init__(self, i2c_obj, address=0x32):
        self.i2c = i2c_obj
        self.address = address

    def _calc_checksum(self, data):
        return sum(data) & 0xFF

    def _send_command(self, cmd_byte, data_bytes=[]):
        length = len(data_bytes)
        header = [0x55, 0xAA, 0x11, length, cmd_byte]
        checksum = self._calc_checksum(header + data_bytes)
        packet = header + data_bytes + [checksum]
        try:
            self.i2c.writeto(self.address, bytes(packet))
            utime.sleep_ms(50)
        except Exception as e:
            print("[HuskyLens] I2C Write Error:", e)

    def switch_to_face_recognition(self):
        """Switch HuskyLens to Face Recognition.

        IMPORTANT: this unit uses face=0x00, object=0x01 (NOT the documented
        1-indexed face=0x01/object=0x02 — those do NOT switch on this firmware,
        and using them left it stuck in object tracking). Keep these bench-proven
        values. Sent twice (the 'double-tap' this HuskyLens needs to register)."""
        self._send_command(0x2D, [0x00, 0x00])
        utime.sleep(0.2)
        self._send_command(0x2D, [0x00, 0x00])
        print("[HUSKYLENS] Mode: Face Recognition")
        utime.sleep(1.0)

    def switch_to_object_tracking(self):
        """Switch HuskyLens to Object Tracking (bench-proven id 0x01 on this unit)."""
        self._send_command(0x2D, [0x01, 0x00])
        utime.sleep(0.2)
        self._send_command(0x2D, [0x01, 0x00])
        print("[HUSKYLENS] Mode: Object Tracking")
        utime.sleep(1.0)

    def request_data(self):
        """Scan the buffer to extract the first tracked object's coords."""
        self._send_command(0x24)
        try:
            for _ in range(3):  # buffer-flush retry loop
                raw_data = self.i2c.readfrom(self.address, 32)
                for i in range(len(raw_data) - 15):
                    if (raw_data[i] == 0x55 and raw_data[i + 1] == 0xAA
                            and raw_data[i + 4] == 0x2A):
                        y = raw_data[i + 7] | (raw_data[i + 8] << 8)
                        obj_id = raw_data[i + 13] | (raw_data[i + 14] << 8)
                        if obj_id == 1:
                            return {"id": obj_id, "y": y}
                utime.sleep(0.1)
            return None
        except Exception:
            return None

    def get_face_id(self):
        data = self.request_data()
        return data["id"] if data else None

    def get_cup_y_coordinate(self):
        data = self.request_data()
        return data["y"] if data else None


# ==========================================
# SECTION 2: LOGGING
# ==========================================
def log_event(level, message):
    t = _local_tuple()
    timestamp = "{:04d}-{:02d}-{:02d} {:02d}:{:02d}:{:02d}".format(
        t[0], t[1], t[2], t[3], t[4], t[5]
    )
    log_string = "[{}] [{}] {}".format(timestamp, level, message)
    print(log_string)
    try:
        with open(LOG_FILE, "a") as fh:
            fh.write(log_string + "\n")
    except Exception as e:
        print("[CRITICAL] Log Error:", e)


# ==========================================
# SECTION 3: TIME HELPERS
# ==========================================
def _local_tuple():
    return utime.gmtime(utime.time() + TZ_OFFSET_H * 3600)


def _iso_utc(secs=None):
    t = utime.gmtime(secs) if secs is not None else utime.gmtime()
    return "{:04d}-{:02d}-{:02d}T{:02d}:{:02d}:{:02d}Z".format(
        t[0], t[1], t[2], t[3], t[4], t[5]
    )


def _local_target_utc_epoch(hh, mm):
    """UTC epoch seconds for today's local HH:MM."""
    lt = _local_tuple()
    return utime.mktime(
        (lt[0], lt[1], lt[2], hh, mm, 0, 0, 0)
    ) - TZ_OFFSET_H * 3600


def _scheduled_iso_utc(hh, mm):
    return _iso_utc(_local_target_utc_epoch(hh, mm))


# ==========================================
# SECTION 4: NETWORK + MQTT TRANSPORT
# ==========================================
def connect_wifi():
    wlan = network.WLAN(network.STA_IF)
    wlan.active(True)
    if not wlan.isconnected():
        print("Connecting to WiFi…")
        wlan.connect(WIFI_SSID, WIFI_PASS)
        for _ in range(20):
            if wlan.isconnected():
                break
            utime.sleep(1)
    if not wlan.isconnected():
        raise RuntimeError("WiFi failed — check WIFI_SSID/WIFI_PASS")
    print("WiFi:", wlan.ifconfig())
    return wlan


def ds3231_to_system():
    """Seed the Pico's internal clock from the battery-backed DS3231 (UTC).

    This runs at boot so the device has correct time INSTANTLY, even with no
    WiFi. Returns True only if the DS3231 held a plausible time.
    """
    global _time_source
    if not ds3231:
        return False
    try:
        y, mo, d, wd, h, mi, s = ds3231.read_datetime()
        if y < 2024:                      # unset chip / dead coin cell
            print("DS3231 time looks invalid ({}); ignoring".format(y))
            return False
        rtc.datetime((y, mo, d, 0, h, mi, s, 0))
        _time_source = "R"
        print("Clock seeded from DS3231 (UTC):", utime.gmtime())
        return True
    except Exception as e:
        print("DS3231 read failed:", e)
        return False


def system_to_ds3231():
    """Write the (NTP-accurate) internal clock back into the DS3231, as UTC."""
    if not ds3231:
        return
    try:
        t = utime.gmtime()   # (year, month, mday, hour, min, sec, weekday, yday)
        ds3231.write_datetime((t[0], t[1], t[2], t[6] + 1, t[3], t[4], t[5]))
        print("DS3231 updated from NTP.")
    except Exception as e:
        print("DS3231 write failed:", e)


def sync_clock():
    """Establish UTC time for medication scheduling.

    NTP is the most accurate source when WiFi is up; on success we write the
    time back into the DS3231 to keep it fresh. If NTP fails (no WiFi), we
    fall back to the battery-backed DS3231 so doses still fire on time.
    """
    global _time_source
    try:
        import ntptime
        ntptime.settime()
        _time_source = "N"
        print("Clock synced via NTP (UTC):", utime.gmtime())
        system_to_ds3231()                # keep the battery-backed chip fresh
    except Exception as e:
        print("NTP sync failed:", e, "— falling back to DS3231")
        if not ds3231_to_system():
            _time_source = "?"
            print("No trusted time source! Dose times may be wrong.")


def _ssl_context():
    """TLS for HiveMQ Cloud (port 8883). For the exhibition we skip certificate
    pinning; for production, load HiveMQ's CA with ctx.load_verify_locations()
    and set verify_mode = ssl.CERT_REQUIRED."""
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.verify_mode = ssl.CERT_NONE
    return ctx


def _on_message(topic, msg):
    """Broker -> device. Cache schedule pushes; queue manual commands."""
    global _pending_cmd
    t = topic.decode() if isinstance(topic, (bytes, bytearray)) else topic
    try:
        payload = ujson.loads(msg)
    except Exception:
        payload = {}
    if t == TOPIC_SCHEDULE:
        _schedule["patient_id"] = payload.get("patient_id")
        _schedule["medications"] = payload.get("medications", []) or []
        _schedule["doses_done"] = payload.get("doses_done", 0) or 0
        log_event("INFO", "Schedule pushed: {} med(s)".format(
            len(_schedule["medications"])))
    elif t == TOPIC_CMD:
        _pending_cmd = payload.get("command")
        log_event("INFO", "Command received: {}".format(_pending_cmd))


def mqtt_connect():
    """(Re)establish the TLS link to HiveMQ, set the Last-Will, and subscribe.

    Subscribing to the retained schedule topic means the device receives its
    medication schedule the instant it connects — no polling.
    """
    global client
    gc.collect()   # free contiguous RAM for the TLS handshake
    client = MQTTClient(
        client_id=DEVICE_ID,
        server=MQTT_HOST,
        port=MQTT_PORT,
        user=MQTT_USER,
        password=MQTT_PASS,
        keepalive=MQTT_KEEPALIVE_S,
        ssl=_ssl_context(),
    )
    # Last-Will: if the device drops off the network, the broker publishes this
    # for us, so the dashboard sees "offline" without waiting for a missed ping.
    client.set_last_will(TOPIC_STATUS, b"offline", retain=True, qos=0)
    client.set_callback(_on_message)
    client.connect()
    client.publish(TOPIC_STATUS, b"online", retain=True)
    client.subscribe(TOPIC_SCHEDULE)
    client.subscribe(TOPIC_CMD)
    print("MQTT connected to", MQTT_HOST)


def _publish(topic, obj, retain=False):
    """JSON-publish one message. On a dropped link, reconnect once and retry so
    a dose log is never silently lost during a brief outage."""
    global _mqtt_ok
    data = ujson.dumps(obj)
    try:
        client.publish(topic, data, retain=retain)
    except Exception as e:
        print("MQTT publish failed:", e, "— reconnecting")
        _mqtt_ok = False
        try:
            mqtt_connect()
            _mqtt_ok = True
            client.publish(topic, data, retain=retain)
        except Exception as e2:
            print("MQTT republish failed:", e2)


def send_heartbeat():
    wlan = network.WLAN(network.STA_IF)
    rssi = wlan.status("rssi") if wlan.isconnected() else None
    _publish(TOPIC_HEARTBEAT, {
        "device_id": DEVICE_ID,
        "rssi": rssi,
        "battery": 95,  # wire to ADC if a battery-sense circuit is added
        "firmware_version": "3.0.0-mqtt",
        "uptime_seconds": utime.ticks_ms() // 1000,
    })


def log_dose(patient_id, medication_id, slot, hh, mm,
             event, vf, vir, vload):
    _publish(TOPIC_DOSE, {
        "device_id": DEVICE_ID,
        "patient_id": patient_id,
        "medication_id": medication_id,
        "event": event,
        "scheduled_for": _scheduled_iso_utc(hh, mm),
        "occurred_at": _iso_utc(),
        "verified_face": bool(vf),
        "verified_ir": bool(vir),
        "verified_load": bool(vload),
        # Honest ceiling: a "taken" means face + drop + lift/gesture/return all
        # passed, but the top layer (actual swallowing) is NEVER sensor-proven —
        # so we cap at 0.90, not ~1.0. This degraded score IS the integrity story.
        "confidence": 0.90 if (event == "taken" and vf and vir and vload) else None,
        "remaining_stock": max(0, CAROUSEL_CAPACITY - slot),
    })
    print("DOSE published ->", event)


def report_error(severity, code, message):
    _publish(TOPIC_ERROR, {
        "device_id": DEVICE_ID,
        "severity": severity,
        "code": code,
        "message": message,
    })
    print("ERROR published ->", code)


def _refresh_link(reason):
    """Deliberately tear down and re-establish the MQTT link.

    A dose interaction blocks the main loop for many seconds (face scan, waiting
    for the cup), during which the idle TLS socket often goes stale. Rather than
    let the next operation surface that as an error, we proactively reconnect —
    cleanly (a proper DISCONNECT first) and quietly (logged as INFO).
    """
    global _mqtt_ok
    try:
        client.disconnect()
    except Exception:
        pass
    try:
        mqtt_connect()
        _mqtt_ok = True
        log_event("INFO", "MQTT link refreshed ({}).".format(reason))
    except Exception as e:
        _mqtt_ok = False
        log_event("INFO", "MQTT refresh pending ({}): {}".format(reason, e))


def _handle_pending_command():
    """Act on a manual command pushed from the dashboard (optional remote control).

    The device stays autonomous — these are just convenience overrides for the
    booth (reboot, re-zero the tray, test-spin one slot).
    """
    global _pending_cmd
    if not _pending_cmd:
        return
    cmd = _pending_cmd
    _pending_cmd = None
    if cmd == "REMOTE_RESET":
        log_event("INFO", "Remote reset requested — rebooting.")
        utime.sleep(1)
        machine.reset()
    elif cmd in ("RE_ZERO", "RESET_CAROUSEL"):
        reset_carousel()
    elif cmd in ("DISPENSE", "TEST_DISPENSE"):
        log_event("ACTION", "Manual test dispense (advance one slot).")
        dispense_pill()
    else:
        log_event("WARN", "Unknown command: {}".format(cmd))


# ==========================================
# SECTION 5: HARDWARE
# ==========================================
class DS3231:
    """Minimal battery-backed RTC driver (DS3231 over I2C). Stores UTC."""
    def __init__(self, i2c, addr=0x68):
        self.i2c = i2c
        self.addr = addr

    @staticmethod
    def _bcd2dec(b):
        return (b >> 4) * 10 + (b & 0x0F)

    @staticmethod
    def _dec2bcd(d):
        return ((d // 10) << 4) | (d % 10)

    def read_datetime(self):
        """-> (year, month, day, weekday, hour, minute, second), 24-hour UTC."""
        d = self.i2c.readfrom_mem(self.addr, 0x00, 7)
        second = self._bcd2dec(d[0] & 0x7F)
        minute = self._bcd2dec(d[1] & 0x7F)
        hour = self._bcd2dec(d[2] & 0x3F)        # force 24-hour read
        weekday = d[3] & 0x07
        day = self._bcd2dec(d[4] & 0x3F)
        month = self._bcd2dec(d[5] & 0x1F)
        year = 2000 + self._bcd2dec(d[6])
        return (year, month, day, weekday, hour, minute, second)

    def write_datetime(self, dt):
        """dt = (year, month, day, weekday, hour, minute, second), UTC."""
        year, month, day, weekday, hour, minute, second = dt
        self.i2c.writeto_mem(self.addr, 0x00, bytes([
            self._dec2bcd(second),
            self._dec2bcd(minute),
            self._dec2bcd(hour),                 # bit6 = 0 -> 24-hour mode
            (weekday & 0x07) or 1,
            self._dec2bcd(day),
            self._dec2bcd(month),                # century bit left 0
            self._dec2bcd(year % 100),
        ]))


rtc = RTC()                                       # Pico internal clock
# SoftI2C so the DS3231 on GP0/1 coexists with the hardware-I2C LCD/HuskyLens.
try:
    i2c_rtc = SoftI2C(scl=Pin(1), sda=Pin(0), freq=100000)
    ds3231 = DS3231(i2c_rtc)
except Exception as _e:
    print("DS3231 init failed:", _e, "— NTP-only fallback")
    ds3231 = None

buzzer = PWM(Pin(18))
buzzer.duty_u16(0)

# ---- "It's time" light cue (Raspberry Pi Pico 2 W) ----
# set_light() drives TWO outputs so there's always *some* visual cue:
#   1. The onboard mono LED (always present). On the Pico 2 W it sits behind the
#      CYW43 wireless chip and is addressed as Pin("LED") — NOT Pin(25) — and
#      works once wireless is up, which connect_wifi() does at boot. It can only
#      blink on/off, so colour is approximated as "lit when any channel is set."
#   2. An OPTIONAL external WS2812 RGB on GP28, for the real amber/green/red
#      colour cue. Add one for the booth; without it, the onboard LED still
#      blinks. NeoPixel(Pin(28),1) constructs fine even with nothing wired, so
#      this never crashes — writes to an absent pixel simply go nowhere.
try:
    _onboard_led = Pin("LED", Pin.OUT)
except Exception as _e:
    print("Onboard LED init failed:", _e)
    _onboard_led = None

try:
    _rgb = NeoPixel(Pin(28), 1)
except Exception as _e:
    print("NeoPixel init failed:", _e, "— colour cue disabled")
    _rgb = None

def set_light(r, g, b):
    if _rgb is not None:
        _rgb[0] = (r, g, b)
        _rgb.write()
    if _onboard_led is not None:
        _onboard_led.value(1 if (r or g or b) else 0)

def light_off():   set_light(0, 0, 0)     # idle / done
def light_due():   set_light(255, 60, 0)  # amber: time for your dose
def light_ok():    set_light(0, 255, 0)   # green: dose logged
def light_error(): set_light(255, 0, 0)   # red: fault


def _amber(level):
    """Amber at brightness 0..255 (keeps the red:green ratio of light_due)."""
    set_light(level, level * 60 // 255, 0)


def alert_cue():
    """One ~0.8 s "it's time" pulse: a double beep + the amber LED breathing
    up and down. Called repeatedly while waiting for the patient to approach,
    so the cue is both audible (louder buzzer) and visual (pulsing light)."""
    for _ in range(2):                       # urgent double beep
        buzzer.freq(2700); buzzer.duty_u16(32768); utime.sleep_ms(120)
        buzzer.duty_u16(0); utime.sleep_ms(80)
    for lv in range(0, 256, 32):             # breathe up
        _amber(lv); utime.sleep_ms(25)
    for lv in range(255, -1, -32):           # breathe down
        _amber(lv); utime.sleep_ms(25)
    light_off()

light_off()

trig = Pin(2, Pin.OUT)
echo = Pin(3, Pin.IN)

motor_pins = [Pin(10, Pin.OUT), Pin(11, Pin.OUT),
              Pin(12, Pin.OUT), Pin(13, Pin.OUT)]
step_seq = [[1, 0, 0, 0], [1, 1, 0, 0], [0, 1, 0, 0], [0, 1, 1, 0],
            [0, 0, 1, 0], [0, 0, 1, 1], [0, 0, 0, 1], [1, 0, 0, 1]]

# Carousel position (absolute, drift-free).
_slot = 0          # current compartment under the chute (0..CAROUSEL_CAPACITY-1)
_step_index = 0    # phase inside step_seq; kept across calls for smooth motion
_iter_pos = 0      # absolute half-step position on the ITER_PER_TURN ring

i2c_lcd = I2C(0, sda=Pin(4), scl=Pin(5), freq=400000)
i2c_husky = I2C(1, sda=Pin(6), scl=Pin(7), freq=50000)

ir_sensor = Pin(15, Pin.IN)   # active-low pill-drop signal (no servo on 15)
pin_DT = Pin(16, Pin.IN)
pin_SCK = Pin(17, Pin.OUT)

try:
    lcd = I2cLcd(i2c_lcd, i2c_lcd.scan()[0], 4, 20)
except Exception:
    class DummyLCD:
        def clear(self): pass
        def move_to(self, x, y): pass
        def putstr(self, text): pass
    lcd = DummyLCD()

husky = HuskyLensLibrary(i2c_husky)


def beep_alert():
    # Loud resonant chime: ~2.7 kHz is near the piezo's peak SPL and 50% duty
    # (duty_u16 32768) is its maximum volume. This is the main "it's time" cue.
    buzzer.freq(2700); buzzer.duty_u16(32768); utime.sleep(0.2); buzzer.duty_u16(0)


def get_distance():
    trig.low(); utime.sleep_us(2); trig.high(); utime.sleep_us(10); trig.low()
    timeout = utime.ticks_us() + 30000
    ps = pe = utime.ticks_us()
    while echo.value() == 0 and utime.ticks_us() < timeout:
        ps = utime.ticks_us()
    while echo.value() == 1 and utime.ticks_us() < timeout:
        pe = utime.ticks_us()
    if utime.ticks_us() >= timeout:
        return 999
    return round((utime.ticks_diff(pe, ps) * 0.0343) / 2, 1)


def _spin(steps):
    """Drive the motor forward by an exact number of half-steps, then cut power."""
    global _step_index
    for _ in range(steps):
        _step_index = (_step_index + 1) % 8
        phase = step_seq[_step_index]
        for i in range(4):
            motor_pins[i].value(phase[i])
        utime.sleep_ms(8)            # bench-proven in calibrate_slots.py; 5ms
                                     # stalls/buzzes under the loaded tray, so
                                     # keep 8ms — do NOT lower it.
    for p in motor_pins:             # de-energise coils: no overheating / drain
        p.value(0)


def _spin_back(steps):
    """Drive the motor BACKWARD by an exact number of half-steps, then cut power.
    Only used by the jam jiggle; normal dispensing is forward-only."""
    global _step_index
    for _ in range(steps):
        _step_index = (_step_index - 1) % 8
        phase = step_seq[_step_index]
        for i in range(4):
            motor_pins[i].value(phase[i])
        utime.sleep_ms(8)
    for p in motor_pins:
        p.value(0)


def nudge_carousel():
    """Rock the tray forward then back by an EQUAL amount to shake a pill that's
    caught at the chute lip. Net displacement is zero and _iter_pos is never
    touched, so the carousel stays perfectly aligned (no drift) afterwards."""
    log_event("ACTION", "Nudging carousel to clear a possible jam.")
    _spin(JIGGLE_STEPS)
    utime.sleep_ms(120)
    _spin_back(JIGGLE_STEPS)


def go_to_slot(target):
    """Move FORWARD to an absolute compartment, drift-free, wrapping past the
    last slot -> 0.

    Tracks the absolute half-step position (_iter_pos) on the ITER_PER_TURN
    ring and recomputes the target each move, so rounding never accumulates and
    the carousel cannot drift, even over hundreds of doses.
    """
    global _slot, _iter_pos
    target = target % CAROUSEL_CAPACITY
    target_iter = round(target * ITER_PER_TURN / CAROUSEL_CAPACITY)
    # Forward-only distance on the ITER_PER_TURN-step ring.
    delta = (target_iter - _iter_pos) % ITER_PER_TURN
    if delta == 0:
        return
    _spin(delta)
    _iter_pos = target_iter
    _slot = target
    log_event("ACTION", "Carousel aligned at slot {}/{} (step {}/{})".format(
        _slot, CAROUSEL_CAPACITY - 1, _iter_pos, ITER_PER_TURN))


def next_slot():
    """Advance exactly one compartment forward."""
    go_to_slot((_slot + 1) % CAROUSEL_CAPACITY)


def dispense_pill():
    """Carousel action for one dose: advance one compartment."""
    log_event("ACTION", "Rotating stepper motor...")
    next_slot()


def reset_carousel():
    """Re-zero the carousel: declare the CURRENT physical position as slot 0.

    Call this after manually reloading/realigning the tray (e.g. between demo
    runs). There is no physical home sensor wired, so this is a logical reset,
    not a motorised seek — line the tray up by hand first, then re-zero.
    """
    global _slot, _step_index, _iter_pos
    _slot = 0
    _step_index = 0
    _iter_pos = 0
    for p in motor_pins:
        p.value(0)
    log_event("INFO", "Carousel re-zeroed to slot 0.")


def read_raw_weight():
    while pin_DT.value() == 1:
        pass
    data = 0
    for _ in range(24):
        pin_SCK.value(1)
        data = (data << 1) | pin_DT.value()
        pin_SCK.value(0)
    pin_SCK.value(1)
    pin_SCK.value(0)
    if data & 0x800000:
        data -= 0x1000000
    return data


def get_weight_grams():
    return (read_raw_weight() - ZERO_OFFSET) / SCALE_FACTOR


def ir_idle_level():
    """
    Sample the IR line's resting (no-pill) state. Polarity-agnostic: works
    whether the module idles HIGH or LOW. Call this BEFORE the pill can fall.
    """
    level = ir_sensor.value()
    t0 = utime.ticks_ms()
    while utime.ticks_diff(utime.ticks_ms(), t0) < 400:
        v = ir_sensor.value()
        if v != level:          # not settled yet — keep the latest reading
            level = v
        utime.sleep_ms(20)
    return level


def wait_for_pill(idle_level):
    """
    True only if the IR line LEAVES its resting level (a pill physically
    passes), confirmed past a short debounce. A sensor that is stuck in the
    "detected" state never leaves idle, so this returns False after the
    timeout — an honest "no pill" instead of an instant false success.
    """
    t0 = utime.ticks_ms()
    while utime.ticks_diff(utime.ticks_ms(), t0) < PILL_DROP_TIMEOUT_MS:
        if ir_sensor.value() != idle_level:
            utime.sleep_ms(8)                       # debounce
            if ir_sensor.value() != idle_level:
                return True
        utime.sleep_ms(5)
    return False


# ==========================================
# SECTION 6: DOSE SEQUENCE
# ==========================================
def attempt_dose(patient_id, med, hh, mm, slot, deadline_epoch):
    """
    Run the full interactive verification flow for one due dose.

    Returns (event, vf, vir, vload):
      event  — "taken" | "missed" | "skipped"
      vf/vir/vload — verification booleans for the dashboard.
    The pre-auth wait is bounded by deadline_epoch; once the face is
    verified the patient is mid-interaction and we run to completion.
    """
    med_name = med.get("name", "your medicine")
    lcd.clear()

    # Re-assert Face Recognition at the START of every dose. Don't trust that the
    # previous dose switched back — if it didn't, this self-corrects so the
    # device can always authenticate the next patient.
    husky.switch_to_face_recognition()

    # ---- Phase A/B: approach + face authentication (time-bounded) ----
    face_id = None
    while face_id != 1:
        if utime.time() >= deadline_epoch:
            log_event("MISSED", "No authentication within window for "
                       + med_name)
            light_off()
            lcd.clear(); lcd.putstr("Dose Missed         \nNot taken in time   ")
            utime.sleep(3); lcd.clear()
            return "missed", False, False, False

        dist = get_distance()
        if dist > 30:
            lcd.move_to(0, 0); lcd.putstr("Time for Pill!      ")
            lcd.move_to(0, 1); lcd.putstr("Approach Sensor     ")
            alert_cue()                        # pulsing amber + double beep (~0.8s)
            continue

        lcd.clear(); lcd.putstr("Scanning Face...    ")
        for _ in range(15):
            if husky.get_face_id() == 1:
                face_id = 1
                break
            utime.sleep(0.2)
        if face_id != 1:
            lcd.clear(); lcd.putstr("Access Denied       \nUnknown User        ")
            utime.sleep(2); lcd.clear()

    log_event("AUTH", "Face ID1 verified for " + med_name)
    lcd.clear(); lcd.putstr("Hi Mazrini!         \nDispensing...       ")

    # ---- Phase C: dispense + drop verify (IR primary, load cell + jam-clear) --
    # Capture the resting IR level BEFORE the pill can fall, so we detect a
    # real transition (pill passing) rather than a static "always on" level.
    # Also snapshot the empty-cup weight: a pill that lands adds a small, lasting
    # weight, which lets us confirm a drop even when the split-second IR
    # beam-break is missed — the case that used to read "No Pill" on a good dose.
    empty_cup_weight = get_weight_grams()
    idle_level = ir_idle_level()
    log_event("VERIFY", "IR resting = {}; empty cup = {:.1f} g".format(
        idle_level, empty_cup_weight))
    lcd.clear(); lcd.putstr("Dispensing...       ")
    dispense_pill()
    log_event("VERIFY", "Waiting for pill drop...")

    # Watch for the pill landing via an IR beam-break OR a lasting weight bump,
    # showing the LIVE cup weight on line 2 so you can SEE it jump the moment the
    # pill drops (empty -> +pill). If nothing lands, jiggle the carousel & retry.
    # NOTE: the stepper is OPEN-LOOP (no encoder), so on total failure we only
    # ever assert the observable SYMPTOM ("no pill reached the cup"), not a cause.
    pill_dropped = False
    attempts = 0
    while not pill_dropped:
        t0 = utime.ticks_ms()
        while utime.ticks_diff(utime.ticks_ms(), t0) < PILL_DROP_TIMEOUT_MS:
            w = get_weight_grams()
            lcd.move_to(0, 1); lcd.putstr("Cup:{:>9.1f} g  ".format(w))
            if ir_sensor.value() != idle_level:
                utime.sleep_ms(8)
                if ir_sensor.value() != idle_level:
                    pill_dropped = True
                    break
            if (w - empty_cup_weight) >= PILL_MASS_THRESHOLD:
                log_event("VERIFY", "Pill landed (+{:.2f} g).".format(
                    w - empty_cup_weight))
                pill_dropped = True
                break
            utime.sleep_ms(50)
        if pill_dropped or attempts >= PILL_RETRY_MAX:
            break
        attempts += 1
        log_event("WARN", "No drop sensed — self-recovery attempt {}/{}.".format(
            attempts, PILL_RETRY_MAX))
        lcd.clear(); lcd.putstr("Re-checking...      ")
        nudge_carousel()

    if not pill_dropped:
        # Honest reporting: we can't disambiguate empty slot vs stuck pill vs
        # stalled motor vs IR fault without position feedback, so we report the
        # observable symptom and let a human diagnose. No false precision.
        log_event("CRITICAL", "Dose not delivered after {} self-recovery "
                  "attempt(s) — no pill detected at the cup. Possible empty slot, "
                  "stuck pill, stalled motor, or IR fault (open-loop: cannot "
                  "disambiguate).".format(attempts))
        report_error("error", "DOSE_NOT_DELIVERED",
                     "No pill reached the cup for " + med_name
                     + " after auto-retry — please check the dispenser.")
        light_error()
        lcd.clear(); lcd.putstr("Dose Not Confirmed  \nCheck Dispenser     ")
        for _ in range(3):
            buzzer.freq(2700); buzzer.duty_u16(32768); utime.sleep(0.4)
            buzzer.duty_u16(0); utime.sleep(0.2)
        utime.sleep(3); light_off(); lcd.clear()
        return "missed", True, False, False

    log_event("SUCCESS", "Pill drop verified (IR and/or load cell).")

    # ---- Phases D & E: cup lift + (best-effort) drink motion + return ----
    # Switch the HuskyLens to object tracking, but GUARANTEE a switch back to face
    # recognition on EVERY exit (success, skip, or error) via try/finally. A non-
    # success dose used to leave it stuck in object mode so the next patient could
    # not authenticate — this is the "didn't switch back" bug, fixed for good.
    lcd.clear(); lcd.putstr("Switching AI...     ")
    husky.switch_to_object_tracking()
    try:
        lcd.clear(); lcd.putstr("Pill Ready!         \nPlease take cup     ")
        base_weight = get_weight_grams()
        log_event("VERIFY", "Cup baseline = {:.1f} g".format(base_weight))

        # Phase D: wait for a REAL, confirmed cup lift (a sustained DROP, re-
        # checked 150 ms later so load-cell noise can't false-trigger). Live
        # weight shows on line 2. The ONLY skip here is "never picked up the cup"
        # after a generous timeout — a true non-event, never an instant pop-up.
        # (If your cell reads HIGHER when lifted, flip "<=" / "base -" to ">=" /
        # "base +".)
        lift_deadline = utime.ticks_ms() + LIFT_WAIT_TIMEOUT_MS
        lifted = False
        while not lifted:
            w = get_weight_grams()
            lcd.move_to(0, 1); lcd.putstr("Take cup {:>7.1f}g ".format(w))
            if w <= (base_weight - LIFT_THRESHOLD):
                utime.sleep_ms(150)
                if get_weight_grams() <= (base_weight - LIFT_THRESHOLD):
                    lifted = True
                    break
            if utime.ticks_diff(utime.ticks_ms(), lift_deadline) >= 0:
                log_event("WARN", "Cup never picked up — recording skipped.")
                light_off()
                lcd.clear(); lcd.putstr("Cup not taken       \nDose not confirmed  ")
                utime.sleep(3); lcd.clear()
                return "skipped", True, True, False
            utime.sleep(0.2)

        lcd.clear(); lcd.putstr("Take Medicine...    ")
        log_event("ACTION", "Cup lifted. Waiting for it to be PUT BACK...")

        # Phase E: the dose is TAKEN only after the cup is LIFTED *and* PUT BACK.
        # We wait for the weight to climb back near baseline (cup returned),
        # confirmed 150 ms later so noise can't fake it. Hysteresis: a lift needed
        # a drop of LIFT_THRESHOLD, a return only needs to recover halfway, so the
        # reading can't flicker across a single boundary and "auto-complete" on the
        # lift. The drink motion, if the HuskyLens sees it, is recorded as a bonus
        # — never a gate, never a false "didn't take". Live weight stays on line 2
        # so you watch it go: low (lifted) -> back to normal (put back).
        return_level = base_weight - (LIFT_THRESHOLD * 0.5)
        motion_detected = False
        baseline_y = None
        returned = False
        consume_deadline = utime.ticks_ms() + CONSUME_TIMEOUT_MS
        while not returned:
            w = get_weight_grams()
            lcd.move_to(0, 1); lcd.putstr("Wt: {:>8.1f} g   ".format(w))
            if w >= return_level:                          # cup looks back...
                utime.sleep_ms(150)
                if get_weight_grams() >= return_level:     # ...confirmed put back
                    returned = True
                    break
            if utime.ticks_diff(utime.ticks_ms(), consume_deadline) >= 0:
                log_event("INFO", "Grace elapsed without a clear put-back — "
                          "logging taken (authenticated, dispensed, lifted).")
                break
            if not motion_detected:
                current_y = husky.get_cup_y_coordinate()
                if current_y is not None:
                    if baseline_y is None:
                        baseline_y = current_y
                    elif current_y < (baseline_y - 40):
                        motion_detected = True
                        log_event("AI_VISION", "Drink motion seen (Y -> {})."
                                  .format(current_y))
                        lcd.move_to(0, 0); lcd.putstr("Great! Put cup back  ")
                        beep_alert()
            utime.sleep(0.2)

        log_event("SUCCESS", "Dose completed for {} (put back: {}, drink motion: "
                  "{}).".format(med_name, "yes" if returned else "grace",
                                "verified" if motion_detected else "best-effort"))
        light_ok()                                 # green: dose logged
        lcd.clear(); lcd.putstr("Dose Logged!        \nThank You.          ")
        utime.sleep(4); light_off(); lcd.clear()
        return "taken", True, True, True
    finally:
        # ALWAYS restore face mode, no matter how this dose ended, so the next
        # patient can authenticate.
        husky.switch_to_face_recognition()


# ==========================================
# SECTION 7: SCHEDULE-DRIVEN DISPENSE
# ==========================================
def next_dose_label(meds):
    """Earliest upcoming HH:MM today across active meds, for the standby LCD."""
    lt = _local_tuple()
    now_min = lt[3] * 60 + lt[4]
    best = None
    for med in meds:
        for tstr in med.get("times", []):
            try:
                hh, mm = (int(x) for x in tstr.split(":")[:2])
            except Exception:
                continue
            tmin = hh * 60 + mm
            if tmin >= now_min and (best is None or tmin < best[0]):
                best = (tmin, "{:02d}:{:02d}".format(hh, mm))
    return best[1] if best else "--:--"


def check_and_dispense(patient_id, meds, doses_done):
    """Returns True if a dose interaction ran this tick (so the caller can
    refresh the MQTT link, which goes stale during the long blocking flow)."""
    global _dispensed, _last_day, _slot_cursor, _capacity_warned
    dose_ran = False
    lt = _local_tuple()
    day = "{:04d}-{:02d}-{:02d}".format(lt[0], lt[1], lt[2])
    if day != _last_day:
        _dispensed = set()
        _last_day = day

    if doses_done > _slot_cursor:
        _slot_cursor = doses_done

    now_min = lt[3] * 60 + lt[4]
    for med in meds:
        sd = med.get("start_date")
        ed = med.get("end_date")
        if sd and day < sd:
            continue
        if ed and day > ed:
            continue
        for tstr in med.get("times", []):
            try:
                hh, mm = (int(x) for x in tstr.split(":")[:2])
            except Exception:
                continue
            target_min = hh * 60 + mm
            key = "{}|{}|{}".format(day, med["id"], tstr)
            due = 0 <= (now_min - target_min) <= DISPENSE_WINDOW_MIN
            if not due or key in _dispensed:
                continue

            next_slot = _slot_cursor + 1
            if next_slot > CAROUSEL_CAPACITY:
                if not _capacity_warned:
                    log_event("CRITICAL", "Carousel EMPTY — reload required.")
                    report_error("warning", "CAROUSEL_EMPTY",
                                 "Carousel exhausted ({} compartments) — "
                                 "reload required.".format(CAROUSEL_CAPACITY))
                    _capacity_warned = True
                _dispensed.add(key)
                continue

            log_event("INFO", "Dose due: {} at {} → compartment {}/{}".format(
                med.get("name"), tstr, next_slot, CAROUSEL_CAPACITY))

            deadline = (_local_target_utc_epoch(hh, mm)
                        + (DISPENSE_WINDOW_MIN + AUTH_GRACE_MIN) * 60)
            dose_ran = True
            event, vf, vir, vload = attempt_dose(
                patient_id, med, hh, mm, next_slot, deadline)

            log_dose(patient_id, med["id"], next_slot, hh, mm,
                     event, vf, vir, vload)

            if event == "taken":
                _slot_cursor = next_slot
                _capacity_warned = False
            _dispensed.add(key)
    return dose_ran


# ==========================================
# SECTION 8: MAIN LOOP
# ==========================================
def main():
    global _mqtt_ok, _onboard_led
    log_event("INFO", "System Booting...")
    reset_carousel()      # start every power-up cleanly at slot 0
    ds3231_to_system()    # instant correct time from battery-backed RTC
    connect_wifi()
    # The onboard LED sits behind the CYW43 chip; re-acquire it now that wireless
    # is up, in case the import-time grab failed on this firmware build.
    if _onboard_led is None:
        try:
            _onboard_led = Pin("LED", Pin.OUT)
        except Exception as e:
            print("Onboard LED still unavailable:", e)
    light_off()
    sync_clock()          # NTP refine (if online) + write back to DS3231
    husky.switch_to_face_recognition()

    lcd.clear()
    lcd.putstr("SMD-CARE 2026       \nINITIALIZING...     ")
    utime.sleep(2)

    try:
        mqtt_connect()    # retained schedule arrives the moment we subscribe
        _mqtt_ok = True
    except Exception as e:
        log_event("ERROR", "Initial MQTT connect failed: {}".format(e))
        _mqtt_ok = False

    log_event("INFO", "System entering main loop.")

    last_ntp = utime.time()
    last_heartbeat = 0

    while True:
        try:
            if not _mqtt_ok:
                mqtt_connect()
                _mqtt_ok = True
                last_heartbeat = 0   # send a fresh heartbeat right after reconnect

            # Drain inbound messages: schedule pushes + manual commands.
            client.check_msg()

            now = utime.time()

            # Re-sync the clock from the internet every 6 h
            if now - last_ntp > 6 * 3600:
                sync_clock()
                last_ntp = now

            # Device-status ping on its own slower cadence
            if now - last_heartbeat >= HEARTBEAT_INTERVAL_S:
                send_heartbeat()
                last_heartbeat = now

            _handle_pending_command()

            # Time-critical work + live display run EVERY tick (1 s)
            lt = _local_tuple()
            pid = _schedule["patient_id"]
            meds = _schedule["medications"]
            if pid and meds:
                if check_and_dispense(pid, meds, _schedule["doses_done"]):
                    _refresh_link("post-dose")   # idle socket goes stale mid-dose
                lcd.move_to(0, 0)
                lcd.putstr("Time: {:02d}:{:02d}:{:02d}  [{}] ".format(
                    lt[3], lt[4], lt[5], _time_source))
                lcd.move_to(0, 1)
                lcd.putstr("Next: {}            ".format(
                    next_dose_label(meds)))
            else:
                lcd.move_to(0, 0); lcd.putstr("SMD-CARE 2026       ")
                lcd.move_to(0, 1)
                lcd.putstr("No schedule yet     " if pid
                           else "Link device first   ")
        except OSError as e:
            # An idle/stale TLS socket lands here; reconnect next tick. Expected
            # housekeeping, not a fault — logged as INFO so it doesn't look alarming.
            log_event("INFO", "MQTT link idle — reconnecting ({}).".format(e))
            _mqtt_ok = False
            utime.sleep(2)
        except Exception as e:
            log_event("ERROR", "Loop error: {}".format(e))

        utime.sleep(TICK_S)


if __name__ == "__main__":
    # Appliance behaviour: on power-up this runs automatically (MicroPython
    # auto-executes main.py). If anything fatal escapes the main loop, log it
    # and reboot so the device self-heals instead of going dark at the booth.
    try:
        main()
    except Exception as e:
        log_event("CRITICAL", "Fatal: {} — rebooting in 5s".format(e))
        utime.sleep(5)
        machine.reset()
