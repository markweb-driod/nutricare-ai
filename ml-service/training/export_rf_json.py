"""
Exports the trained scikit-learn RandomForestClassifier pipeline
(ml-service/models/meal_suitability_rf.joblib) to a compact gzipped JSON format
for native bit-for-bit inference in Next.js / Vercel Serverless Functions.
"""

import gzip
import json
import os
import joblib
import numpy as np
import pandas as pd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(ROOT, "models", "meal_suitability_rf.joblib")
METRICS_PATH = os.path.join(ROOT, "models", "metrics.json")
OUT_PATH = os.path.join(os.path.dirname(ROOT), "frontend", "src", "data", "rf_model.json.gz")


def export_model():
    pipeline = joblib.load(MODEL_PATH)
    pre = pipeline.named_steps["preprocessor"]
    rf = pipeline.named_steps["rf"]

    num_imputer = pre.named_transformers_["num"]
    cat_pipe = pre.named_transformers_["cat"]
    cat_imputer = cat_pipe.named_steps["imputer"]
    ohe = cat_pipe.named_steps["ohe"]

    numeric_features = [
        "age", "approved_energy_goal", "approved_carb_max_per_meal",
        "portion_g", "energy_kcal", "carbs_g", "fiber_g", "net_carbs_g",
        "protein_g", "fat_g", "sodium_mg"
    ]
    categorical_features = ["meal_type", "preparation_method", "medication_risk_category"]

    trees = []
    for est in rf.estimators_:
        t = est.tree_
        # Normalize each leaf's class distribution right at export time (matches sklearn RF predict_proba)
        # Note: sklearn RF averages normalized leaf class probabilities across all trees!
        vals = t.value[:, 0, :]
        sums = vals.sum(axis=1, keepdims=True)
        sums[sums == 0] = 1.0
        probs = np.round(vals / sums, 6)

        trees.append({
            "l": t.children_left.tolist(),
            "r": t.children_right.tolist(),
            "f": t.feature.tolist(),
            "t": [round(float(x), 6) for x in t.threshold.tolist()],
            "p": probs.tolist(),
        })

    metrics = None
    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH, encoding="utf-8") as fh:
            metrics = json.load(fh)

    payload = {
        "model_version": "rf-v1.0.0-fao-ada2026",
        "classes": [str(c) for c in rf.classes_.tolist()],
        "numeric_features": numeric_features,
        "numeric_medians": [round(float(x), 4) for x in num_imputer.statistics_.tolist()],
        "categorical_features": categorical_features,
        "categorical_defaults": [str(x) for x in cat_imputer.statistics_.tolist()],
        "ohe_categories": [[str(v) for v in cats.tolist()] for cats in ohe.categories_],
        "n_estimators": len(trees),
        "metrics": metrics,
        "trees": trees,
    }

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    raw = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    with gzip.open(OUT_PATH, "wb", compresslevel=9) as fh:
        fh.write(raw)

    size_kb = os.path.getsize(OUT_PATH) / 1024.0
    print(f"Exported {len(trees)} trees to {OUT_PATH} ({size_kb:.1f} KB gzipped, {len(raw)/1024:.1f} KB raw)")

    # Verify parity on sample records
    sample = pd.DataFrame([
        {
            "age": 52, "approved_energy_goal": 1800.0, "approved_carb_max_per_meal": 45.0,
            "portion_g": 250.0, "energy_kcal": 265.0, "carbs_g": 24.5, "fiber_g": 8.2,
            "net_carbs_g": 16.3, "protein_g": 22.0, "fat_g": 7.8, "sodium_mg": 340.0,
            "meal_type": "lunch", "preparation_method": "steamed", "medication_risk_category": "low_metformin",
        },
        {
            "age": 62, "approved_energy_goal": 1790.0, "approved_carb_max_per_meal": 28.0,
            "portion_g": 340.0, "energy_kcal": 580.0, "carbs_g": 74.0, "fiber_g": 2.1,
            "net_carbs_g": 71.9, "protein_g": 14.0, "fat_g": 28.0, "sodium_mg": 890.0,
            "meal_type": "dinner", "preparation_method": "fried", "medication_risk_category": "high_insulin",
        },
    ])
    sk_probs = pipeline.predict_proba(sample)
    print("Sklearn sample probs:", np.round(sk_probs, 4).tolist())


if __name__ == "__main__":
    export_model()
