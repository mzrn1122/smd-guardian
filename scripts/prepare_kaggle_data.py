"""
Build the adherence training set from the REAL Kaggle dataset
(programmer3/iot-based-chronic-medication-adherence-dataset), replacing the old
synthetic generator (scripts/prepare-kaggle-data.ts).

It downloads the dataset, then for each dose event computes the SAME 8 temporal
features our live model uses (see src/lib/ml/feature-engineering.ts), derived
ONLY from that patient's earlier events — so training matches what the API can
actually compute at serve time from dose_events.

Feature order (all normalised 0–1), identical to feature-engineering.ts:
  [0] hour_of_day / 24
  [1] day_of_week / 7          (Sun=0 … Sat=6)
  [2] is_weekend               (0|1)
  [3] streak_taken / 10
  [4] streak_missed / 10
  [5] avg_punctuality_min / 60 (proxied by reminder_response_time)
  [6] adherence_7d             (0–1)
  [7] doses_today / 5

Output: src/data/adherence-training.json  ([{ "features": [8], "label": 0|1 }])

Run:  python scripts/prepare_kaggle_data.py
"""
import json
import os

import kagglehub
import pandas as pd

OUT = os.path.join("src", "data", "adherence-training.json")
WEEK_MS = 7 * 86_400_000


def clamp01(x: float) -> float:
    return max(0.0, min(1.0, x))


def main() -> None:
    path = kagglehub.dataset_download(
        "programmer3/iot-based-chronic-medication-adherence-dataset"
    )
    csv = os.path.join(path, "medication_adherence.csv")
    df = pd.read_csv(csv)

    # Normalise the few columns we use.
    df["timestamp"] = pd.to_datetime(df["timestamp"], errors="coerce")
    df = df.dropna(subset=["timestamp", "taken"])
    df["taken"] = df["taken"].astype(int)
    # reminder_response_time stands in for "minutes late" (punctuality proxy).
    df["resp"] = pd.to_numeric(
        df.get("reminder_response_time"), errors="coerce"
    ).fillna(0.0)

    samples: list[dict] = []

    # Process each patient's events in chronological order so the temporal
    # features (streaks / 7-day adherence / doses today) are causal.
    for _pid, grp in df.groupby("patient_id"):
        grp = grp.sort_values("timestamp")
        history: list[dict] = []  # prior events for THIS patient

        for _, row in grp.iterrows():
            ts = row["timestamp"]
            target_ms = ts.value // 1_000_000  # ns -> ms
            hour = ts.hour
            # pandas weekday: Mon=0..Sun=6 -> convert to JS Sun=0..Sat=6
            dow = (ts.weekday() + 1) % 7
            is_weekend = 1 if dow in (0, 6) else 0

            # Trailing streaks from the tail of prior history.
            streak_taken = streak_missed = 0
            for h in reversed(history):
                if h["taken"]:
                    if streak_missed:
                        break
                    streak_taken += 1
                else:
                    if streak_taken:
                        break
                    streak_missed += 1

            # Avg punctuality over the last 10 TAKEN doses.
            taken_recent = [h for h in history if h["taken"]][-10:]
            avg_punc = (
                sum(h["resp"] for h in taken_recent) / len(taken_recent)
                if taken_recent
                else 0.0
            )

            # 7-day rolling adherence (fraction taken); default 0.8 if no history.
            window = [h for h in history if h["t"] >= target_ms - WEEK_MS]
            adherence_7d = (
                sum(h["taken"] for h in window) / len(window) if window else 0.8
            )

            # Doses already logged today (same calendar date), prior events only.
            day_key = ts.date()
            doses_today = sum(1 for h in history if h["day"] == day_key)

            features = [
                hour / 24,
                dow / 7,
                float(is_weekend),
                min(streak_taken, 10) / 10,
                min(streak_missed, 10) / 10,
                min(avg_punc, 60) / 60,
                clamp01(adherence_7d),
                min(doses_today, 5) / 5,
            ]
            label = int(row["taken"])
            samples.append({"features": features, "label": label})

            history.append(
                {"taken": label, "resp": float(row["resp"]), "t": target_ms, "day": day_key}
            )

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(samples, f)

    taken = sum(s["label"] for s in samples)
    print(
        f"Wrote {len(samples)} samples to {OUT}  "
        f"(taken {taken}, missed {len(samples) - taken}, "
        f"taken-rate {taken / max(len(samples), 1):.1%})"
    )


if __name__ == "__main__":
    main()
