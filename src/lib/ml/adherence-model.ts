/**
 * A tiny TensorFlow.js binary classifier that predicts whether the next dose
 * will be taken. Trained on-demand (small data -> a few seconds on the CPU
 * backend) and cached in memory by the API route.
 *
 *   Input(8) -> Dense(16, relu) -> Dropout(0.2) -> Dense(8, relu) -> Dense(1, sigmoid)
 */
import * as tf from "@tensorflow/tfjs";

export interface TrainResult {
  model: tf.LayersModel;
  accuracy: number;
}

// TF.js registers every layer variable in ONE global registry (keyed by name).
// We (re)train repeatedly and can train concurrently, so the auto-generated
// names (dense_Dense1/2…) collide → "Variable with name … already registered".
// A process-unique suffix on every layer + model name guarantees no collision,
// even across Next.js hot-reloads (which reset this counter but not TF's engine).
let __modelUid = 0;
function uid(): string {
  __modelUid += 1;
  return `${Date.now().toString(36)}_${__modelUid}`;
}

export async function trainModel(
  features: number[][],
  labels: number[],
): Promise<TrainResult> {
  // Force the pure-JS CPU backend — there is no WebGL/GPU in a Node server.
  await tf.setBackend("cpu");
  await tf.ready();

  const xs = tf.tensor2d(features);
  const ys = tf.tensor2d(labels.map((l) => [l]));

  const tag = uid();
  const model = tf.sequential({ name: `adherence_${tag}` });
  model.add(
    tf.layers.dense({
      inputShape: [8],
      units: 16,
      activation: "relu",
      name: `d1_${tag}`,
    }),
  );
  model.add(tf.layers.dropout({ rate: 0.2, name: `drop_${tag}` }));
  model.add(tf.layers.dense({ units: 8, activation: "relu", name: `d2_${tag}` }));
  model.add(
    tf.layers.dense({ units: 1, activation: "sigmoid", name: `out_${tag}` }),
  );

  const optimizer = tf.train.adam();
  model.compile({
    optimizer,
    loss: "binaryCrossentropy",
    metrics: ["accuracy"],
  });

  // Adherence data is imbalanced (most doses are taken), so an unweighted model
  // collapses to always predicting "taken". Weight each class inversely to its
  // frequency so the rare — and clinically important — MISSED class is learned.
  const nTaken = labels.filter((l) => l === 1).length;
  const nMissed = labels.length - nTaken;
  const total = labels.length || 1;
  const classWeight = {
    0: total / (2 * Math.max(1, nMissed)),
    1: total / (2 * Math.max(1, nTaken)),
  };

  const h = await model.fit(xs, ys, {
    epochs: 80,
    batchSize: 32,
    validationSplit: 0.2,
    shuffle: true,
    classWeight,
    verbose: 0,
  });

  const valAcc = h.history.val_acc as number[] | undefined;
  const acc = h.history.acc as number[] | undefined;
  const last = valAcc?.[valAcc.length - 1] ?? acc?.[acc.length - 1] ?? 0;

  xs.dispose();
  ys.dispose();
  optimizer.dispose(); // Adam allocates its own variables; free them too.
  return { model, accuracy: Number(last) };
}

/** Probability (0–1) that the next dose will be MISSED. */
export function predictMissRisk(
  model: tf.LayersModel,
  features: number[],
): number {
  const input = tf.tensor2d([features]);
  const out = model.predict(input) as tf.Tensor;
  const pTaken = out.dataSync()[0];
  input.dispose();
  out.dispose();
  return Math.max(0, Math.min(1, 1 - pTaken));
}

/** Serialise weights as plain JSON (for optional disk/DB caching). */
export function exportWeights(model: tf.LayersModel) {
  return model
    .getWeights()
    .map((w) => ({ shape: w.shape, data: Array.from(w.dataSync()) }));
}
