/**
 * Sanity-check training on the REAL Kaggle-derived dataset: loads
 * src/data/adherence-training.json, holds out 20% as a test set, trains the
 * production model (src/lib/ml/adherence-model.ts) on the rest, and reports
 * held-out accuracy + a taken/missed breakdown.
 *
 * Run:  npx tsx scripts/train-eval.ts
 */
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { trainModel, predictMissRisk } from "../src/lib/ml/adherence-model";

interface Sample {
  features: number[];
  label: 0 | 1;
}

const data = JSON.parse(
  readFileSync(join(process.cwd(), "src", "data", "adherence-training.json"), "utf-8"),
) as Sample[];

// Deterministic shuffle (seeded) so the split is reproducible.
let seed = 42;
const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const shuffled = [...data].sort(() => rand() - 0.5);

const cut = Math.floor(shuffled.length * 0.8);
const train = shuffled.slice(0, cut);
const test = shuffled.slice(cut);

async function main() {
  console.log(`Training on ${train.length} samples, testing on ${test.length}…`);
  const { model, accuracy } = await trainModel(
    train.map((s) => s.features),
    train.map((s) => s.label),
  );

  // Score every test sample with the continuous miss-risk the gauge uses.
  const missedRisks: number[] = [];
  const takenRisks: number[] = [];
  for (const s of test) {
    const r = predictMissRisk(model, s.features);
    (s.label === 0 ? missedRisks : takenRisks).push(r);
  }

  // AUC = P(risk of a random MISSED dose > risk of a random TAKEN dose).
  // This is what actually matters for a ranking/gauge model. 0.5 = no signal.
  let wins = 0, ties = 0;
  for (const m of missedRisks) for (const t of takenRisks) {
    if (m > t) wins++; else if (m === t) ties++;
  }
  const pairs = missedRisks.length * takenRisks.length || 1;
  const auc = (wins + 0.5 * ties) / pairs;
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(a.length, 1);

  console.log(`\nInternal val accuracy (during fit): ${(accuracy * 100).toFixed(1)}%`);
  console.log(`AUC (ranking quality):             ${auc.toFixed(3)}   [0.5 = random, 1.0 = perfect]`);
  console.log(`Mean miss-risk — actually MISSED:  ${mean(missedRisks).toFixed(3)}`);
  console.log(`Mean miss-risk — actually TAKEN:   ${mean(takenRisks).toFixed(3)}`);
  console.log(`Separation (missed − taken):       ${(mean(missedRisks) - mean(takenRisks)).toFixed(3)}   (higher = better)`);

  // Dump per-sample test predictions so the plotting script can draw ROC +
  // risk-separation figures from the real numbers.
  writeFileSync(
    join(process.cwd(), "scripts", "eval-output.json"),
    JSON.stringify({
      auc,
      meanMissed: mean(missedRisks),
      meanTaken: mean(takenRisks),
      missedRisks,
      takenRisks,
    }),
  );
  console.log("\nWrote scripts/eval-output.json for plotting.");
}

main();
