"""
Render compact, poster-ready ML result figures from the REAL held-out
predictions dumped by scripts/train-eval.ts (scripts/eval-output.json):

  1) ROC curve (with AUC)            -> poster/ml_roc.(png|svg)
  2) Risk separation: missed vs taken -> poster/ml_separation.(png|svg)
  3) Both side-by-side (compact)      -> poster/ml_results.(png|svg)

Run:  npx tsx scripts/train-eval.ts   (first, to refresh eval-output.json)
      python scripts/plot_ml_results.py
"""
import json
import os

import matplotlib.pyplot as plt
import numpy as np

CYAN = "#06b6d4"   # taken / "good"
AMBER = "#f59e0b"  # missed / "at-risk"
INK = "#0f172a"

with open(os.path.join("scripts", "eval-output.json"), encoding="utf-8") as f:
    d = json.load(f)

missed = np.array(d["missedRisks"])   # true positives (label = missed)
taken = np.array(d["takenRisks"])     # true negatives (label = taken)
auc = d["auc"]

os.makedirs("poster", exist_ok=True)
plt.rcParams.update({"font.size": 11, "font.family": "DejaVu Sans", "axes.edgecolor": "#cbd5e1"})


def roc_points():
    """Sweep thresholds; positive class = MISSED dose."""
    thresholds = np.linspace(0, 1, 200)
    tpr = [(missed >= t).mean() for t in thresholds]
    fpr = [(taken >= t).mean() for t in thresholds]
    return np.array(fpr), np.array(tpr)


def draw_roc(ax):
    fpr, tpr = roc_points()
    ax.plot([0, 1], [0, 1], "--", color="#94a3b8", lw=1, label="Random (0.50)")
    ax.plot(fpr, tpr, color=CYAN, lw=2.6, label=f"Guardian model ({auc:.2f})")
    ax.fill_between(fpr, tpr, color=CYAN, alpha=0.10)
    ax.set_xlim(0, 1); ax.set_ylim(0, 1.02)
    ax.set_xlabel("False-positive rate")
    ax.set_ylabel("True-positive rate")
    ax.set_title("ROC — miss-risk ranking", fontweight="bold", color=INK)
    ax.legend(loc="lower right", frameon=False, fontsize=9)
    ax.text(0.04, 0.90, f"AUC = {auc:.2f}", fontsize=15, fontweight="bold",
            color=INK, transform=ax.transAxes)


def draw_separation(ax):
    m_mean, t_mean = missed.mean(), taken.mean()
    # Jittered points to show the real distribution behind the means.
    for x, arr, c in [(0, taken, CYAN), (1, missed, AMBER)]:
        jit = x + (np.random.RandomState(0).rand(len(arr)) - 0.5) * 0.28
        ax.scatter(jit, arr, s=10, color=c, alpha=0.25, edgecolors="none")
    bars = ax.bar([0, 1], [t_mean, m_mean], width=0.5,
                  color=[CYAN, AMBER], alpha=0.9, zorder=3)
    for b, v in zip(bars, [t_mean, m_mean]):
        ax.text(b.get_x() + b.get_width() / 2, v + 0.03, f"{v:.2f}",
                ha="center", fontweight="bold", color=INK)
    ax.set_xticks([0, 1]); ax.set_xticklabels(["Doses TAKEN", "Doses MISSED"])
    ax.set_ylabel("Predicted miss-risk")
    ax.set_ylim(0, 1.0)
    ax.set_title("Risk separation", fontweight="bold", color=INK)
    ax.annotate(
        f"+{m_mean - t_mean:.2f} gap",
        xy=(1, m_mean), xytext=(0.5, max(m_mean, t_mean) + 0.22),
        ha="center", fontsize=10, fontweight="bold", color=INK,
        arrowprops=dict(arrowstyle="->", color="#64748b"),
    )


def save(fig, name):
    for ext in ("png", "svg"):
        fig.savefig(f"poster/{name}.{ext}", dpi=200, bbox_inches="tight",
                    transparent=True)
    print(f"  poster/{name}.png / .svg")


# Individual figures.
for fn, name, size in [(draw_roc, "ml_roc", (4.2, 3.4)),
                       (draw_separation, "ml_separation", (4.2, 3.4))]:
    fig, ax = plt.subplots(figsize=size)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    fn(ax)
    fig.tight_layout()
    save(fig, name)
    plt.close(fig)

# Combined compact panel for the poster.
fig, (a1, a2) = plt.subplots(1, 2, figsize=(8.4, 3.4))
for ax in (a1, a2):
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
draw_roc(a1)
draw_separation(a2)
fig.suptitle(
    "Adherence miss-risk model — held-out test (560 doses)",
    fontweight="bold", color=INK, y=1.04,
)
fig.tight_layout()
save(fig, "ml_results")
plt.close(fig)
print("Done.")
