"""Генерация синтетического датасета, обучение и оценка модели.

Запуск из каталога ml/:
    python scripts/train.py                  # полный прогон
    python scripts/train.py --users 800      # быстрый прогон
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from collections import defaultdict
from datetime import date
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from gift_ml.encoders import SemanticEncoder  # noqa: E402
from gift_ml.features import FEATURE_NAMES, FeatureBuilder  # noqa: E402
from gift_ml.schemas import Wishlist  # noqa: E402
from gift_ml.synth import build_datasets, split_items  # noqa: E402

# Ограничения монотонности: модель не должна, например, повышать оценку за
# большее сходство с «что не дарить». Это защищает от артефактов синтетики.
MONOTONIC = {
    "wish_max": 1, "wish_mean": 1, "interest_max": 1, "avoid_max": -1, "wish_minus_avoid": 1,
    "cat_match": 1, "cat_avoid": -1, "over_budget": -1,
}


def featurize(rows: list[dict], builder: FeatureBuilder, encoder: SemanticEncoder) -> np.ndarray:
    encoder.encode_text(sorted({r["gift_text"] for r in rows}))  # прогрев кэша батчами
    all_wish = set()
    for r in rows:
        wl = Wishlist.from_dict(r["wishlist"])
        all_wish.update(it.text() for it in wl.items)
    encoder.encode_text(sorted(all_wish))

    X = np.zeros((len(rows), len(FEATURE_NAMES)), dtype=np.float32)
    ctx_cache: dict[str, object] = {}
    for i, r in enumerate(rows):
        ctx = ctx_cache.get(r["user_id"])
        if ctx is None:
            ctx = ctx_cache[r["user_id"]] = builder.wish_context(Wishlist.from_dict(r["wishlist"]))
        emb = encoder.encode_text([r["gift_text"]])[0]
        X[i] = builder.features(ctx, emb, r["gift_price"])
    return X


def ece(y: np.ndarray, p: np.ndarray, bins: int = 10) -> float:
    edges = np.linspace(0, 1, bins + 1)
    idx = np.clip(np.digitize(p, edges) - 1, 0, bins - 1)
    total = 0.0
    for b in range(bins):
        m = idx == b
        if m.any():
            total += m.mean() * abs(y[m].mean() - p[m].mean())
    return float(total)


def metrics(y: np.ndarray, p: np.ndarray, true_p: np.ndarray) -> dict:
    from sklearn.metrics import brier_score_loss, log_loss, roc_auc_score

    return {
        "roc_auc": round(float(roc_auc_score(y, p)), 4),
        "brier": round(float(brier_score_loss(y, p)), 4),
        "log_loss": round(float(log_loss(y, np.clip(p, 1e-6, 1 - 1e-6))), 4),
        "ece": round(ece(y, p), 4),
        "mae_vs_true_p": round(float(np.abs(p - true_p).mean()), 4),
        "corr_vs_true_p": round(float(np.corrcoef(p, true_p)[0, 1]), 4),
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--users", type=int, default=4000, help="пользователей в обучении")
    ap.add_argument("--test-users", type=int, default=1000)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--out", default=str(ROOT / "artifacts"))
    args = ap.parse_args()

    from sklearn.calibration import CalibratedClassifierCV
    from sklearn.ensemble import HistGradientBoostingClassifier
    from sklearn.impute import SimpleImputer
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import make_pipeline
    from sklearn.preprocessing import StandardScaler

    t0 = time.time()
    train, test = build_datasets(args.users, args.test_users, args.seed)
    data_dir = ROOT / "data"
    data_dir.mkdir(exist_ok=True)
    for name, rows in (("train", train), ("test", test)):
        with open(data_dir / f"{name}.jsonl", "w", encoding="utf-8") as fh:
            for r in rows:
                fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"датасет: train={len(train)} test={len(test)} "
          f"(доля «понравилось» {np.mean([r['label'] for r in train]):.2f})")

    encoder = SemanticEncoder()
    # якоря категорий — только обучающие товары: тестовые подарки модели незнакомы
    train_items, _ = split_items()
    anchor_items = sorted(i.ru for i in train_items)
    builder = FeatureBuilder(encoder, set(anchor_items))
    X_tr, X_te = featurize(train, builder, encoder), featurize(test, builder, encoder)
    y_tr = np.array([r["label"] for r in train])
    y_te = np.array([r["label"] for r in test])
    tp_te = np.array([r["true_p"] for r in test])
    print(f"признаки посчитаны за {time.time() - t0:.0f} с")

    # группировка по пользователю внутри калибровки не нужна: CV по строкам даёт
    # небольшую утечку контекста, но тестовая выборка честная (новые пользователи и товары)
    hgb = HistGradientBoostingClassifier(
        max_iter=300, learning_rate=0.05, max_leaf_nodes=15, min_samples_leaf=40,
        l2_regularization=1.0, random_state=args.seed,
        monotonic_cst=[MONOTONIC.get(n, 0) for n in FEATURE_NAMES],
    )
    model = CalibratedClassifierCV(hgb, method="isotonic", cv=5).fit(X_tr, y_tr)
    p_te = model.predict_proba(X_te)[:, 1]

    baseline = make_pipeline(SimpleImputer(strategy="median", add_indicator=True), StandardScaler(),
                             LogisticRegression(max_iter=1000)).fit(X_tr, y_tr)
    p_base = baseline.predict_proba(X_te)[:, 1]

    from sklearn.metrics import roc_auc_score

    wish_idx = FEATURE_NAMES.index("wish_max")
    sim_only = np.nan_to_num(X_te[:, wish_idx], nan=0.0)

    report = {
        "test_setup": "новые пользователи; подарки — товары, не встречавшиеся в обучении",
        "n_train": len(train), "n_test": len(test),
        "model": metrics(y_te, p_te, tp_te),
        "baseline_logreg": metrics(y_te, p_base, tp_te),
        "baseline_similarity_only_auc": round(float(roc_auc_score(y_te, sim_only)), 4),
        "oracle_auc_true_p": round(float(roc_auc_score(y_te, tp_te)), 4),
        "by_gift_kind": {},
        "by_language": {},
        "calibration_bins": [],
    }
    kinds = defaultdict(list)
    for i, r in enumerate(test):
        kinds[r["gift_kind"]].append(i)
    for k, idx in sorted(kinds.items()):
        idx = np.array(idx)
        report["by_gift_kind"][k] = {"n": len(idx), "pred_mean": round(float(p_te[idx].mean()), 3),
                                     "true_p_mean": round(float(tp_te[idx].mean()), 3),
                                     "label_mean": round(float(y_te[idx].mean()), 3)}
    is_en = np.array([r["gift_text"].isascii() for r in test])
    for name, m in (("ru", ~is_en), ("en", is_en)):
        report["by_language"][name] = {"n": int(m.sum()), "roc_auc": round(float(roc_auc_score(y_te[m], p_te[m])), 4)}
    edges = np.linspace(0, 1, 11)
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = (p_te >= lo) & (p_te < hi if hi < 1 else p_te <= hi)
        if m.any():
            report["calibration_bins"].append({"bin": f"{lo:.1f}-{hi:.1f}", "n": int(m.sum()),
                                               "pred": round(float(p_te[m].mean()), 3),
                                               "observed": round(float(y_te[m].mean()), 3)})

    version = f"synthetic-{date.today().isoformat()}"
    meta = {"version": version, "metrics": report["model"],
            "text_model": encoder.text_model_name, "text_prefix": encoder.text_prefix,
            "anchor_items": anchor_items}
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    import joblib

    joblib.dump({"model": model, "feature_names": list(FEATURE_NAMES), "meta": meta}, out / "gift_model.joblib",
                compress=3)
    (out / "metrics.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: report[k] for k in ("model", "baseline_logreg", "baseline_similarity_only_auc",
                                             "oracle_auc_true_p", "by_gift_kind", "by_language"
                                             )}, ensure_ascii=False, indent=2))
    print(f"готово за {time.time() - t0:.0f} с → {out / 'gift_model.joblib'}")


if __name__ == "__main__":
    main()
