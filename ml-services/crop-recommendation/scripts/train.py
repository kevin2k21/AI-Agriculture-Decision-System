from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

os.environ.setdefault("MPLCONFIGDIR", "/tmp/matplotlib")

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier, Pool, __version__ as catboost_version
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)

from build_dataset import build_dataset
from common import (
    CATEGORICAL_FEATURES,
    DATASET_PATH,
    MODELS_DIR,
    OUTPUTS_DIR,
    add_engineered_features,
    ensure_dirs,
    git_hash,
    load_crop_requirements,
    read_json,
    utc_now_iso,
    write_json,
)


MODEL_PATH = MODELS_DIR / "crop_model.cbm"
FEATURE_COLUMNS_PATH = MODELS_DIR / "feature_columns.json"
CATEGORICAL_FEATURES_PATH = MODELS_DIR / "categorical_features.json"
METADATA_PATH = MODELS_DIR / "training_metadata.json"
PREPROCESSING_PATH = MODELS_DIR / "preprocessing_pipeline.json"
AREA_DEFAULTS_PATH = MODELS_DIR / "area_defaults.json"
DISTRICT_DEFAULTS_PATH = MODELS_DIR / "district_defaults.json"
METRICS_PATH = OUTPUTS_DIR / "metrics.json"
CONFUSION_MATRIX_PATH = OUTPUTS_DIR / "confusion_matrix.png"
FEATURE_IMPORTANCE_CSV = OUTPUTS_DIR / "feature_importance.csv"
FEATURE_IMPORTANCE_PNG = OUTPUTS_DIR / "feature_importance.png"


NON_FEATURE_COLUMNS = {"Suitable", "Yield", "Production", "Year", "YearRaw"}


def _split_by_year(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, dict]:
    train = df[df["Year"] <= 2018]
    val = df[df["Year"] == 2019]
    test = df[df["Year"] >= 2020]
    strategy = {
        "requested": {"train": "<=2018", "validation": "2019", "test": ">=2020"},
        "used": {"train": "<=2018", "validation": "2019", "test": ">=2020"},
        "fallback_used": False,
    }
    if train.empty or val.empty or test.empty:
        years = sorted(df["Year"].dropna().unique())
        if len(years) < 3:
            raise ValueError("Need at least three distinct years for year-based train/validation/test split.")
        test_year = years[-1]
        val_year = years[-2]
        train = df[df["Year"] < val_year]
        val = df[df["Year"] == val_year]
        test = df[df["Year"] == test_year]
        strategy["fallback_used"] = True
        strategy["used"] = {
            "train": f"<{val_year}",
            "validation": str(val_year),
            "test": str(test_year),
        }
    return train, val, test, strategy


def _prepare_features(df: pd.DataFrame) -> list[str]:
    feature_columns = [c for c in df.columns if c not in NON_FEATURE_COLUMNS]
    return feature_columns


def _metrics(y_true: pd.Series, probs: np.ndarray) -> dict:
    preds = (probs >= 0.5).astype(int)
    return {
        "accuracy": float(accuracy_score(y_true, preds)),
        "precision": float(precision_score(y_true, preds, zero_division=0)),
        "recall": float(recall_score(y_true, preds, zero_division=0)),
        "f1": float(f1_score(y_true, preds, zero_division=0)),
        "roc_auc": float(roc_auc_score(y_true, probs)) if len(set(y_true)) > 1 else None,
        "confusion_matrix": confusion_matrix(y_true, preds).tolist(),
    }


def _plot_confusion(matrix: list[list[int]]) -> None:
    arr = np.array(matrix)
    fig, ax = plt.subplots(figsize=(5, 4))
    image = ax.imshow(arr, cmap="Blues")
    ax.set_title("Confusion Matrix")
    ax.set_xlabel("Predicted")
    ax.set_ylabel("Actual")
    ax.set_xticks([0, 1])
    ax.set_yticks([0, 1])
    for i in range(arr.shape[0]):
        for j in range(arr.shape[1]):
            ax.text(j, i, str(arr[i, j]), ha="center", va="center", color="black")
    fig.colorbar(image, ax=ax)
    fig.tight_layout()
    fig.savefig(CONFUSION_MATRIX_PATH, dpi=160)
    plt.close(fig)


def _save_feature_importance(model: CatBoostClassifier, feature_columns: list[str], pool: Pool) -> pd.DataFrame:
    importance = pd.DataFrame(
        {
            "feature": feature_columns,
            "importance": model.get_feature_importance(pool),
        }
    ).sort_values("importance", ascending=False)
    importance.to_csv(FEATURE_IMPORTANCE_CSV, index=False)
    top = importance.head(25).iloc[::-1]
    fig, ax = plt.subplots(figsize=(8, 7))
    ax.barh(top["feature"], top["importance"])
    ax.set_title("Top Feature Importance")
    ax.set_xlabel("Importance")
    fig.tight_layout()
    fig.savefig(FEATURE_IMPORTANCE_PNG, dpi=160)
    plt.close(fig)
    return importance


def _train_model(train_pool: Pool, val_pool: Pool, use_gpu: bool) -> tuple[CatBoostClassifier, str]:
    params = {
        "iterations": 1000,
        "depth": 8,
        "learning_rate": 0.03,
        "loss_function": "Logloss",
        "eval_metric": "AUC",
        "early_stopping_rounds": 100,
        "random_seed": 42,
        "verbose": 100,
    }
    if use_gpu:
        params["task_type"] = "GPU"
    model = CatBoostClassifier(**params)
    try:
        model.fit(train_pool, eval_set=val_pool, use_best_model=True)
        return model, "GPU" if use_gpu else "CPU"
    except Exception as exc:
        if not use_gpu:
            raise
        print(f"GPU training unavailable, falling back to CPU: {exc}")
        params.pop("task_type", None)
        model = CatBoostClassifier(**params)
        model.fit(train_pool, eval_set=val_pool, use_best_model=True)
        return model, "CPU"


def _save_defaults(df: pd.DataFrame) -> None:
    area_defaults = {
        "global_median_area": float(df["Area"].median()),
        "by_crop": df.groupby("Crop")["Area"].median().to_dict(),
        "by_district_season_crop": {
            "|".join(map(str, idx)): float(value)
            for idx, value in df.groupby(["District", "Season", "Crop"])["Area"].median().items()
        },
    }
    district_defaults = {}
    grouped = df.groupby("District")
    for district, group in grouped:
        state = group["State"].mode().iloc[0]
        soil = group[["SoilPH", "OrganicCarbon", "Clay", "Sand"]].median(numeric_only=True)
        district_defaults[district] = {
            "State": state,
            "SoilPH": float(soil["SoilPH"]),
            "OrganicCarbon": float(soil["OrganicCarbon"]),
            "Clay": float(soil["Clay"]),
            "Sand": float(soil["Sand"]),
        }
    write_json(AREA_DEFAULTS_PATH, area_defaults)
    write_json(DISTRICT_DEFAULTS_PATH, district_defaults)


def train(fetch_missing: bool = True, use_gpu: bool = True, sleep_seconds: float = 1.0) -> dict:
    ensure_dirs()
    df = build_dataset(fetch_missing=fetch_missing, sleep_seconds=sleep_seconds)
    train_df, val_df, test_df, split_strategy = _split_by_year(df)
    feature_columns = _prepare_features(df)
    cat_features = [feature_columns.index(c) for c in CATEGORICAL_FEATURES if c in feature_columns]

    for frame in [train_df, val_df, test_df]:
        for col in CATEGORICAL_FEATURES:
            frame.loc[:, col] = frame[col].astype(str)

    train_pool = Pool(train_df[feature_columns], train_df["Suitable"], cat_features=cat_features)
    val_pool = Pool(val_df[feature_columns], val_df["Suitable"], cat_features=cat_features)
    test_pool = Pool(test_df[feature_columns], test_df["Suitable"], cat_features=cat_features)

    model, task_type = _train_model(train_pool, val_pool, use_gpu=use_gpu)
    test_probs = model.predict_proba(test_pool)[:, 1]
    val_probs = model.predict_proba(val_pool)[:, 1]
    metrics = {"validation": _metrics(val_df["Suitable"], val_probs), "test": _metrics(test_df["Suitable"], test_probs)}

    model.save_model(MODEL_PATH)
    write_json(FEATURE_COLUMNS_PATH, feature_columns)
    write_json(CATEGORICAL_FEATURES_PATH, CATEGORICAL_FEATURES)
    write_json(
        PREPROCESSING_PATH,
        {
            "target": "Suitable = 1 if Yield >= median Yield for the same Crop, else 0",
            "leakage_columns_removed_from_X": ["Yield", "Production"],
            "non_inference_columns_removed_from_X": ["Year", "YearRaw"],
            "categorical_features": CATEGORICAL_FEATURES,
            "engineered_features": {
                "PHDistance": "0 inside [MinPH, MaxPH], else distance to nearest bound",
                "RainDistance": "0 inside [MinRain, MaxRain], else distance to nearest bound",
                "TempDistance": "0 inside [MinTemp, MaxTemp], else distance to nearest bound",
                "AreaLog": "log(Area + 1)",
            },
            "missing_duration_imputation": -1,
            "crop_requirements_source": str((DATASET_PATH.parent / "crop-req.csv").relative_to(DATASET_PATH.parents[1])),
        },
    )
    _save_defaults(df)
    feature_importance = _save_feature_importance(model, feature_columns, test_pool)
    _plot_confusion(metrics["test"]["confusion_matrix"])
    write_json(METRICS_PATH, metrics)

    metadata = {
        "training_date": utc_now_iso(),
        "dataset_size": {
            "total_rows": int(len(df)),
            "train_rows": int(len(train_df)),
            "validation_rows": int(len(val_df)),
            "test_rows": int(len(test_df)),
        },
        "feature_names": feature_columns,
        "categorical_features": CATEGORICAL_FEATURES,
        "catboost_version": catboost_version,
        "metrics": metrics,
        "git_hash": git_hash(),
        "split_strategy": split_strategy,
        "task_type": task_type,
        "model_path": str(MODEL_PATH.relative_to(MODELS_DIR.parents[0])),
        "preprocessing_pipeline": str(PREPROCESSING_PATH.relative_to(MODELS_DIR.parents[0])),
        "top_features": feature_importance.head(20).to_dict(orient="records"),
    }
    write_json(METADATA_PATH, metadata)
    return metadata


def main() -> None:
    parser = argparse.ArgumentParser(description="Train and export the CatBoost crop recommendation model.")
    parser.add_argument("--no-fetch", action="store_true", help="Use existing weather/soil caches only.")
    parser.add_argument("--no-gpu", action="store_true", help="Disable CatBoost GPU attempt.")
    parser.add_argument("--sleep-seconds", type=float, default=1.0)
    args = parser.parse_args()
    metadata = train(fetch_missing=not args.no_fetch, use_gpu=not args.no_gpu, sleep_seconds=args.sleep_seconds)
    print(json.dumps(metadata["metrics"], indent=2))
    print("Top feature importance:")
    for item in metadata["top_features"][:15]:
        print(f"{item['feature']}: {item['importance']:.4f}")


if __name__ == "__main__":
    main()
