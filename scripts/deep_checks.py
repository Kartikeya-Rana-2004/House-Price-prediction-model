"""Is the model as good as its score says, and is its range honest?

    python scripts/deep_checks.py [--model model.bin] [--map map.bin] [--cases cases.json]

1. Hidden squares. A random test set leaves neighbours of every test area in the training set,
   so the model can copy the house next door. Here whole squares of the map are hidden instead.
2. An honest range. The page's "90% range" held the true value 85% of the time. Part of the
   training set is kept back to measure how far off the range is, and the range is widened by
   that much (conformalized quantile regression).
3. Files for a web page that runs the model itself.
"""
import argparse
import gzip
import json
from pathlib import Path
import struct

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.model_selection import KFold, train_test_split

ROOT = Path(__file__).resolve().parents[1]
FEATURES = ["longitude", "latitude", "housing_median_age", "median_income", "rooms_per_household", "people_per_household"]
SETTINGS = dict(max_iter=160, max_leaf_nodes=16, learning_rate=0.1, min_samples_leaf=30, early_stopping=False, random_state=42)
SQUARES = [0.25, 0.5, 1.0, 2.0]  # degrees; one degree is about 69 miles north to south
SEEDS = range(5)


def data():
    d = pd.read_csv(ROOT / "housing.csv")
    d["rooms_per_household"] = d.total_rooms / d.households
    d["people_per_household"] = d.population / d.households
    return d[FEATURES].to_numpy(), d.median_house_value.to_numpy()


def random_folds(n, seed):
    folds = np.zeros(n, "u1")
    for i, (_, test) in enumerate(KFold(5, shuffle=True, random_state=seed).split(np.zeros(n))):
        folds[test] = i
    return folds


def square_folds(X, size, seed):
    """Every area in a square gets the same fold, so a square is either all hidden or all seen."""
    cells = np.unique(np.floor(X[:, :2] / size), axis=0, return_inverse=True)[1].ravel()
    return (np.random.default_rng(seed).permutation(cells.max() + 1)[cells] % 5).astype("u1")


def hidden(X, y, folds, columns=slice(None)):
    guess = np.zeros(len(y))
    for f in np.unique(folds):
        test = folds == f
        guess[test] = HistGradientBoostingRegressor(**SETTINGS).fit(X[~test][:, columns], y[~test]).predict(X[test][:, columns])
    return guess


def r2(y, p):
    return 1 - ((y - p) ** 2).sum() / ((y - y.mean()) ** 2).sum()


def squares(X, y):
    out, kept = [], []
    for size in [None, *SQUARES]:
        misses, scores, blind = [], [], []
        for seed in SEEDS:
            folds = random_folds(len(y), seed) if size is None else square_folds(X, size, seed)
            p = hidden(X, y, folds)
            misses.append(np.abs(y - p).mean()); scores.append(r2(y, p))
            blind.append(np.abs(y - hidden(X, y, folds, slice(2, None))).mean())
            if seed == 0:
                kept.append((folds, p))
        out.append({"square_degrees": size, "average_miss": round(np.mean(misses)), "lowest": round(min(misses)), "highest": round(max(misses)),
                    "r2": round(float(np.mean(scores)), 3), "average_miss_without_location": round(np.mean(blind))})
    return out, kept


def fit_range(X, y):
    train, test = train_test_split(np.arange(len(y)), test_size=0.2, random_state=42)  # the page's own split
    fit, spare = train_test_split(train, test_size=0.25, random_state=7)
    low, high = (HistGradientBoostingRegressor(loss="quantile", quantile=q, **SETTINGS).fit(X[fit], y[fit]) for q in (0.05, 0.95))
    outside = np.maximum(low.predict(X[spare]) - y[spare], y[spare] - high.predict(X[spare]))
    widen = float(np.sort(outside)[int(np.ceil(0.9 * (len(spare) + 1))) - 1])
    a, b = low.predict(X[test]), high.predict(X[test])
    held = lambda w: round(float(((y[test] >= a - w) & (y[test] <= b + w)).mean()), 4)
    middle = HistGradientBoostingRegressor(**SETTINGS).fit(X[train], y[train])
    report = {"asked_for": 0.9, "before": held(0), "after": held(widen), "widened_by": round(widen), "average_width_before": round(float((b - a).mean())),
              "average_width_after": round(float((b - a).mean() + 2 * widen)), "average_miss": round(float(np.abs(y[test] - middle.predict(X[test])).mean()))}
    return report, (middle, low, high), widen, train


def forest(model):
    """base, tree count, nodes per tree, then feature (255 is a leaf), left, right and value."""
    trees = [t.nodes for (t,) in model._predictors]
    nodes = np.concatenate(trees)
    leaf = nodes["is_leaf"].astype(bool)
    return b"".join([struct.pack("<dI", float(model._baseline_prediction.ravel()[0]), len(trees)), bytes(len(t) for t in trees),
                     np.where(leaf, 255, nodes["feature_idx"]).astype("u1").tobytes(), nodes["left"].astype("u1").tobytes(), nodes["right"].astype("u1").tobytes(),
                     np.where(leaf, nodes["value"], nodes["num_threshold"]).astype("<f8").tobytes()])


def main():
    parser = argparse.ArgumentParser()
    for name in ("model", "map", "cases"):
        parser.add_argument(f"--{name}", type=Path)
    args = parser.parse_args()
    X, y = data()
    regions, kept = squares(X, y)
    honest, models, widen, train = fit_range(X, y)
    report = {"hidden_squares": regions, "range": honest, "note": "Hidden-square figures are averages over five random assignments of squares to folds."}
    (ROOT / "evidence").mkdir(exist_ok=True)
    (ROOT / "evidence/deep-checks.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf8")
    print(json.dumps(report, indent=1))
    usual = X[np.random.default_rng(0).choice(train, 64, replace=False)]
    if args.model:
        head = json.dumps({"columns": FEATURES, "widen": widen, "usual": usual.tolist()}, separators=(",", ":")).encode()
        args.model.write_bytes(gzip.compress(struct.pack("<I", len(head)) + head + b"".join(map(forest, models)), 9, mtime=0))
    if args.map:  # each area, then for five kinds of test: the fold it was hidden in and the model's guess
        whole = [np.round(X[:, 0] * -100), np.round(X[:, 1] * 100), np.round(y / 10), np.round(X[:, 3] * 1000), X[:, 2] * 10, np.clip(np.round(X[:, 4] * 100), 0, 65535), np.clip(np.round(X[:, 5] * 100), 0, 65535)]
        body = [c.astype("<u2").tobytes() for c in whole] + [f.tobytes() for f, _ in kept] + [np.clip(np.round(p / 2500), 0, 255).astype("u1").tobytes() for _, p in kept]
        args.map.write_bytes(gzip.compress(b"".join(body), 9, mtime=0))
    if args.cases:
        x = X[::400]
        args.cases.write_text(json.dumps({"x": x.tolist(), "y": [m.predict(x).tolist() for m in models], "widen": widen}), encoding="utf8")


if __name__ == "__main__":
    main()
