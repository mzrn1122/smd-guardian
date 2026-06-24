"""
One-off inspector: downloads the Kaggle adherence dataset and prints its real
structure (files, shape, columns, dtypes, sample rows) so we can decide exactly
which columns map onto our 8-feature model.

Run:  python scripts/inspect_kaggle.py
Needs: pip install kagglehub pandas  +  ~/.kaggle/kaggle.json token
"""
import glob
import os

import kagglehub
import pandas as pd

pd.set_option("display.max_columns", 200)
pd.set_option("display.width", 200)

path = kagglehub.dataset_download(
    "programmer3/iot-based-chronic-medication-adherence-dataset"
)
print("Path to dataset files:", path)
print("=" * 80)

# List everything that was downloaded.
files = []
for root, _dirs, names in os.walk(path):
    for n in names:
        files.append(os.path.join(root, n))
for f in files:
    print(" ", f, f"({os.path.getsize(f):,} bytes)")
print("=" * 80)

# Inspect each CSV / Excel file.
for f in files:
    lower = f.lower()
    try:
        if lower.endswith(".csv"):
            df = pd.read_csv(f)
        elif lower.endswith((".xlsx", ".xls")):
            df = pd.read_excel(f)
        else:
            continue
    except Exception as e:  # noqa: BLE001
        print(f"!! Could not read {f}: {e}")
        continue

    print(f"\n### {os.path.basename(f)}  ->  shape={df.shape}")
    print("--- columns & dtypes ---")
    for col in df.columns:
        nun = df[col].nunique(dropna=True)
        sample = df[col].dropna().head(3).tolist()
        print(f"  {col:35s} {str(df[col].dtype):10s} uniq={nun:<6} e.g. {sample}")
    print("--- first 5 rows ---")
    print(df.head())
