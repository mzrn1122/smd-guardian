/**
 * Generates a synthetic medication-adherence training set that mimics realistic
 * patterns (stand-in for a Kaggle CSV — swap in real data later by emitting the
 * same { features, label } shape).
 *
 * Patterns encoded:
 *   - Morning doses ~90% taken, 5–15 min late
 *   - Evening doses ~65% taken, worse on weekends (~40%)
 *   - 2+ misses in a row -> 55% chance the next is also missed
 *   - 3+ takes in a row  -> 92% chance the next is taken
 *
 * Run once:  npx tsx scripts/prepare-kaggle-data.ts
 * Output:    src/data/adherence-training.json  ([{ features:number[8], label:0|1 }])
 */
import { writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";

interface Sample {
  features: number[];
  label: 0 | 1;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

const SCHEDULE = [
  { hour: 8, slot: "morning" as const },
  { hour: 20, slot: "evening" as const },
];

function simulatePatient(days: number): Sample[] {
  const samples: Sample[] = [];
  const history: { taken: boolean; punc: number; t: number }[] = [];
  const start = Date.now() - days * 86_400_000;

  for (let d = 0; d < days; d++) {
    const dayMs = start + d * 86_400_000;
    const dow = new Date(dayMs).getUTCDay(); // 0 Sun .. 6 Sat
    const isWeekend = dow === 0 || dow === 6;
    let dosesToday = 0;

    for (const s of SCHEDULE) {
      const targetMs = dayMs + s.hour * 3_600_000;

      // Streaks from the tail of prior history.
      let streakTaken = 0;
      let streakMissed = 0;
      for (let i = history.length - 1; i >= 0; i--) {
        if (history[i].taken) {
          if (streakMissed > 0) break;
          streakTaken++;
        } else {
          if (streakTaken > 0) break;
          streakMissed++;
        }
      }

      const takenRecent = history.filter((h) => h.taken).slice(-10);
      const avgPunc = takenRecent.length
        ? takenRecent.reduce((a, h) => a + h.punc, 0) / takenRecent.length
        : 0;

      const weekAgo = targetMs - 7 * 86_400_000;
      const window = history.filter((h) => h.t >= weekAgo);
      const adherence7d = window.length
        ? window.filter((h) => h.taken).length / window.length
        : 0.85;

      const features = [
        s.hour / 24,
        dow / 7,
        isWeekend ? 1 : 0,
        Math.min(streakTaken, 10) / 10,
        Math.min(streakMissed, 10) / 10,
        Math.min(avgPunc, 60) / 60,
        clamp01(adherence7d),
        Math.min(dosesToday, 5) / 5,
      ];

      // Probability of taking, per the encoded behavioural rules.
      let p = s.slot === "morning" ? 0.9 : 0.65;
      if (s.slot === "evening" && isWeekend) p = 0.4;
      if (streakMissed >= 2) p = Math.min(p, 0.45);
      if (streakTaken >= 3) p = Math.max(p, 0.92);

      const taken = Math.random() < p;
      const punc = taken
        ? s.slot === "morning"
          ? 5 + Math.random() * 10
          : 5 + Math.random() * 25
        : 0;

      samples.push({ features, label: taken ? 1 : 0 });
      history.push({ taken, punc, t: targetMs });
      dosesToday++;
    }
  }
  return samples;
}

const all: Sample[] = [];
for (let p = 0; p < 12; p++) all.push(...simulatePatient(45)); // ~1080 samples

const outPath = join(process.cwd(), "src", "data", "adherence-training.json");
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(all));

const taken = all.filter((s) => s.label === 1).length;
console.log(
  `Wrote ${all.length} samples to ${outPath}  (taken ${taken}, missed ${all.length - taken})`,
);
