"""Train the page's estimator on housing.csv and export it for the browser.

The page evaluates the exported trees directly, so the estimate a visitor sees
is a real model prediction. Run from the repo root:
    python scripts/export_site_model.py
"""
import base64
import json
import time
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.inspection import permutation_importance
from sklearn.linear_model import Ridge
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from deep_checks import fit_range

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web" / "src" / "data"
PAGE = ["longitude", "latitude", "housing_median_age", "median_income", "rooms_per_household", "people_per_household"]


def trees(model, shift=0):
    """[feature, threshold, left, right] per split, [value] per leaf."""
    out = []
    for (t,) in model._predictors:
        out.append([[round(float(n["value"]), 1)] if n["is_leaf"] else
                    [int(n["feature_idx"]), round(float(n["num_threshold"]), 5), int(n["left"]), int(n["right"])]
                    for n in t.nodes])
    return {"base": round(float(model._baseline_prediction.ravel()[0]) + shift, 1), "trees": out}


def scores(y, p):
    return {"r2": round(r2_score(y, p), 4), "rmse": round(root_mean_squared_error(y, p)), "mae": round(mean_absolute_error(y, p))}


def income_bands(d):
    """Median value by household income, inland against everywhere else."""
    inland = d.ocean_proximity == "INLAND"
    out = []
    for name, low, high in [("Under $20K", 0, 2), ("$20K to $30K", 2, 3), ("$30K to $40K", 3, 4), ("$40K to $50K", 4, 5), ("$50K to $60K", 5, 6), ("$60K to $80K", 6, 8), ("Over $80K", 8, 99)]:
        g = (d.median_income > low) & (d.median_income <= high)
        out.append([name, int((g & ~inland).sum()), float(d.median_house_value[g & ~inland].median()), int((g & inland).sum()), float(d.median_house_value[g & inland].median())])
    return out


def main():
    d = pd.read_csv(ROOT / "housing.csv")
    missing = int(d.total_bedrooms.isna().sum())
    d["rooms_per_household"] = d.total_rooms / d.households
    d["people_per_household"] = d.population / d.households
    train, test = train_test_split(d, test_size=0.2, random_state=42)
    y, yt = train.median_house_value, test.median_house_value

    # Benchmark: every column, one split, medians taken from the training rows only.
    full = pd.get_dummies(d.drop(columns="median_house_value"), dtype=float)
    full = full.fillna(train.select_dtypes("number").median())
    bench = []
    for name, m in [
        ("Random forest, 100 trees", RandomForestRegressor(100, n_jobs=4, random_state=42)),
        ("Histogram gradient boosting", HistGradientBoostingRegressor(random_state=42)),
        ("Ridge regression", make_pipeline(StandardScaler(), Ridge())),
    ]:
        t = time.perf_counter()
        m.fit(full.loc[train.index], y)
        bench.append({"model": name, **scores(yt, m.predict(full.loc[test.index])), "fitSeconds": round(time.perf_counter() - t, 1)})

    # Page model: only inputs a visitor can set.
    # The range is widened by the amount measured on areas kept back from training.
    Xt = test[PAGE].to_numpy()
    honest, (mid, lo, hi), widen, _ = fit_range(d[PAGE].to_numpy(), d.median_house_value.to_numpy())
    pm, pl, ph = mid.predict(Xt), lo.predict(Xt) - widen, hi.predict(Xt) + widen
    imp = permutation_importance(mid, Xt, yt, n_repeats=5, random_state=42, scoring="neg_root_mean_squared_error")

    rows = Xt[:8]
    (OUT / "model.json").write_text(json.dumps({
        "features": PAGE, "mid": trees(mid), "lo": trees(lo, -widen), "hi": trees(hi, widen),
        "check": [{"x": r.tolist(), "y": [float(a), float(b), float(c)]} for r, a, b, c in zip(rows, pl, pm, ph)],
    }, separators=(",", ":")), encoding="utf8")

    num = d.select_dtypes("number").corr().median_house_value.drop("median_house_value")
    facts = {
        "rows": len(d), "trainRows": len(train), "testRows": len(test), "missingBedrooms": missing,
        "capped": int((d.median_house_value >= 500001).sum()), "median": float(d.median_house_value.median()),
        "page": {**scores(yt, pm), "coverage90": round(float(((yt >= pl) & (yt <= ph)).mean()), 4)},
        "bench": bench, "range": honest,
        "hidden": json.loads((ROOT / "evidence" / "deep-checks.json").read_text(encoding="utf8"))["hidden_squares"],
        "within": {str(k): round(float((np.abs(yt - pm) <= k * 1000).mean()), 4) for k in (10, 25, 50, 100)},
        "medianMiss": round(float(np.abs(yt - pm).median())),
        "income": income_bands(d),
        "importance": sorted([{"feature": f, "rmseIncrease": round(float(v))} for f, v in zip(PAGE, imp.importances_mean)], key=lambda r: -r["rmseIncrease"]),
        "corr": {k: round(float(v), 3) for k, v in num.items()},
        "byProximity": [{"name": k, "n": int(len(g)), "median": float(g.median_house_value.median())} for k, g in d.groupby("ocean_proximity")],
    }
    (OUT / "facts.json").write_text(json.dumps(facts, separators=(",", ":")), encoding="utf8")
    # 20,640 rows as base64 int16 columns: half the size of the same data as JSON.
    cols = [("longitude", 100), ("latitude", 100), ("median_house_value", 0.001), ("median_income", 100),
            ("housing_median_age", 1), ("rooms_per_household", 10), ("people_per_household", 10)]
    # The areas held back for testing, with the page model's guess for each.
    guesses = np.stack([test.index.to_numpy(), np.clip(np.round(pm / 100), 0, 32767)]).astype("<i2")
    (OUT / "test.json").write_text(json.dumps({"n": len(test), "b64": base64.b64encode(guesses.tobytes()).decode()}), encoding="utf8")
    packed = np.stack([np.clip(np.round(d[c] * k), -32768, 32767) for c, k in cols]).astype("<i2")
    (OUT / "points.json").write_text(json.dumps({"n": len(d), "scale": [k for _, k in cols], "b64": base64.b64encode(packed.tobytes()).decode()}), encoding="utf8")
    print(json.dumps(facts, indent=1))


if __name__ == "__main__":
    main()
