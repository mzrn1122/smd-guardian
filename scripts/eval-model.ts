/**
 * Adherence model evaluation — credibility metrics for the exhibition.
 *
 * Run:  npx tsx scripts/eval-model.ts
 *
 * Reports, on a held-out test split, the metrics that actually matter for an
 * imbalanced adherence problem — AUC and precision/recall/F1 on the MISSED
 * class (not just accuracy, which is misleading when most doses are taken) —
 * and compares the neural net against a simple heuristic baseline so you can
 * answer the judges' inevitable "is the ML actually doing anything?".
 *
 * Positive class = a MISSED dose (label 0). Score = predicted miss-risk.
 */
import { readFileSync } from "fs";
import { join } from "path";
import { trainModel, predictMissRisk } from "../src/lib/ml/adherence-model";

interface Sample {
  features: number[];
  label: 0 | 1; // 1 = taken, 0 = missed/skipped
}

// Deterministic shuffle so the numbers are stable across runs (good for slides).
function seededShuffle<T>(arr: T[], seed = 42): T[] {
  const a = [...arr];
  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

interface Metrics {
  auc: number;
  precision: number;
  recall: number;
  f1: number;
  accuracy: number;
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

// ROC AUC via the Mann–Whitney rank statistic. Higher missScore should rank
// actual misses above takes.
function rocAuc(scores: number[], isMiss: boolean[]): number {
  const idx = scores.map((_, i) => i).sort((a, b) => scores[a] - scores[b]);
  const ranks = new Array(scores.length).fill(0);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && scores[idx[j + 1]] === scores[idx[i]]) j++;
    const avgRank = (i + j) / 2 + 1; // average rank for ties (1-based)
    for (let k = i; k <= j; k++) ranks[idx[k]] = avgRank;
    i = j + 1;
  }
  const nPos = isMiss.filter(Boolean).length;
  const nNeg = isMiss.length - nPos;
  if (nPos === 0 || nNeg === 0) return 0.5;
  const sumPosRanks = ranks.reduce((acc, r, k) => acc + (isMiss[k] ? r : 0), 0);
  return (sumPosRanks - (nPos * (nPos + 1)) / 2) / (nPos * nNeg);
}

function metricsFrom(missScores: number[], labels: number[]): Metrics {
  const isMiss = labels.map((l) => l === 0);
  let tp = 0,
    fp = 0,
    tn = 0,
    fn = 0;
  missScores.forEach((s, i) => {
    const predMiss = s >= 0.5;
    if (predMiss && isMiss[i]) tp++;
    else if (predMiss && !isMiss[i]) fp++;
    else if (!predMiss && !isMiss[i]) tn++;
    else fn++;
  });
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  const accuracy = (tp + tn) / missScores.length;
  return { auc: rocAuc(missScores, isMiss), precision, recall, f1, accuracy, tp, fp, tn, fn };
}

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

function printMetrics(name: string, m: Metrics) {
  console.log(`\n  ${name}`);
  console.log(`    AUC ............ ${m.auc.toFixed(3)}`);
  console.log(`    Precision(miss)  ${pct(m.precision)}`);
  console.log(`    Recall(miss) ... ${pct(m.recall)}`);
  console.log(`    F1(miss) ....... ${pct(m.f1)}`);
  console.log(`    Accuracy ....... ${pct(m.accuracy)}`);
  console.log(`    Confusion ...... TP=${m.tp} FP=${m.fp} TN=${m.tn} FN=${m.fn}`);
}

async function main() {
  const path = join(process.cwd(), "src", "data", "adherence-training.json");
  const data = JSON.parse(readFileSync(path, "utf-8")) as Sample[];
  const taken = data.filter((d) => d.label === 1).length;
  console.log(
    `Loaded ${data.length} samples — ${taken} taken / ${data.length - taken} missed ` +
      `(base rate ${pct(taken / data.length)} taken).`,
  );

  // Stratified 80/20 split so both classes appear in train AND test.
  const split = (rows: Sample[]) => {
    const s = seededShuffle(rows);
    const cut = Math.floor(s.length * 0.8);
    return [s.slice(0, cut), s.slice(cut)] as const;
  };
  const [trTaken, teTaken] = split(data.filter((d) => d.label === 1));
  const [trMiss, teMiss] = split(data.filter((d) => d.label === 0));
  const train = seededShuffle([...trTaken, ...trMiss]);
  const test = seededShuffle([...teTaken, ...teMiss]);
  console.log(`Train ${train.length} · Test ${test.length}`);

  // ── Neural net ──
  console.log("\nTraining neural net…");
  const { model } = await trainModel(
    train.map((d) => d.features),
    train.map((d) => d.label),
  );
  const nnScores = test.map((d) => predictMissRisk(model, d.features));
  const nn = metricsFrom(nnScores, test.map((d) => d.label));

  // ── Baseline heuristic: "predict a miss if 7-day adherence < 60%" ──
  // feature[6] = adherence_7d; miss-score = 1 - adherence_7d.
  const baseScores = test.map((d) => 1 - d.features[6]);
  const baseHard = test.map((d) => (d.features[6] < 0.6 ? 0.99 : 0.01));
  const base = metricsFrom(baseHard.map((_, i) => baseScores[i] /* AUC */ ), test.map((d) => d.label));
  // Use the hard rule for the confusion/precision/recall, AUC from the continuous score.
  const baseHardM = metricsFrom(baseHard, test.map((d) => d.label));
  base.precision = baseHardM.precision;
  base.recall = baseHardM.recall;
  base.f1 = baseHardM.f1;
  base.accuracy = baseHardM.accuracy;
  base.tp = baseHardM.tp;
  base.fp = baseHardM.fp;
  base.tn = baseHardM.tn;
  base.fn = baseHardM.fn;

  console.log("\n══════════════ RESULTS (positive class = MISSED dose) ══════════════");
  printMetrics("Neural net (8-feature MLP)", nn);
  printMetrics("Baseline (adherence_7d < 60%)", base);
  console.log(
    `\n  → Neural net lifts AUC by ${((nn.auc - base.auc) * 100).toFixed(1)} pts and ` +
      `miss-recall by ${((nn.recall - base.recall) * 100).toFixed(1)} pts over the heuristic.\n`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
