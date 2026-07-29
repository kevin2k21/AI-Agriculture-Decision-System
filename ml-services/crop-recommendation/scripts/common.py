from __future__ import annotations

import json
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd


ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
MODELS_DIR = ROOT / "models"
OUTPUTS_DIR = ROOT / "outputs"
API_CACHE_DIR = DATA_DIR / "api_cache"

PRODUCTION_PATH = DATA_DIR / "India-Agriculture-Crop-Production.csv"
REQ_PATH = DATA_DIR / "crop-req.csv"
WEATHER_CACHE_PATH = DATA_DIR / "weather_cache.csv"
SOIL_CACHE_PATH = DATA_DIR / "soil_cache.csv"
LOCATION_CACHE_PATH = DATA_DIR / "district_centroids.csv"
DATASET_PATH = DATA_DIR / "training_dataset.csv"

CATEGORICAL_FEATURES = ["State", "District", "Season", "Crop"]
DROP_FROM_X = ["Suitable", "Yield", "Production", "YearRaw", "Year"]


def ensure_dirs() -> None:
    for path in [DATA_DIR, MODELS_DIR, OUTPUTS_DIR, API_CACHE_DIR]:
        path.mkdir(parents=True, exist_ok=True)


def clean_text(value: Any) -> str:
    if pd.isna(value):
        return ""
    return re.sub(r"\s+", " ", str(value).strip())


def key_text(value: Any) -> str:
    return clean_text(value).casefold()


def parse_year_start(value: Any) -> int | None:
    text = clean_text(value)
    if not text:
        return None
    match = re.search(r"(\d{4})", text)
    return int(match.group(1)) if match else None


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def git_hash() -> str | None:
    try:
        result = subprocess.run(
            ["git", "rev-parse", "HEAD"],
            cwd=ROOT,
            text=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            check=True,
        )
    except Exception:
        return None
    value = result.stdout.strip()
    return value or None


def load_crop_requirements() -> pd.DataFrame:
    req = pd.read_csv(REQ_PATH)
    req = req.rename(
        columns={
            "crop": "Crop",
            "min_ph": "MinPH",
            "max_ph": "MaxPH",
            "min_rain": "MinRain",
            "max_rain": "MaxRain",
            "min_temp": "MinTemp",
            "max_temp": "MaxTemp",
            "duration_days": "Duration",
        }
    )
    req["Crop"] = req["Crop"].map(clean_text)
    req["crop_key"] = req["Crop"].map(key_text)
    numeric_cols = ["MinPH", "MaxPH", "MinRain", "MaxRain", "MinTemp", "MaxTemp", "Duration"]
    for col in numeric_cols:
        if col not in req.columns:
            req[col] = np.nan
        req[col] = pd.to_numeric(req[col], errors="coerce")
    req["Duration"] = req["Duration"].fillna(-1)
    return req


def bounded_distance(value: Any, lower: Any, upper: Any) -> float:
    value = float(value)
    lower = float(lower)
    upper = float(upper)
    if value < lower:
        return lower - value
    if value > upper:
        return value - upper
    return 0.0


def add_engineered_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["PHDistance"] = [
        bounded_distance(v, lo, hi) for v, lo, hi in zip(df["SoilPH"], df["MinPH"], df["MaxPH"])
    ]
    df["RainDistance"] = [
        bounded_distance(v, lo, hi)
        for v, lo, hi in zip(df["Rainfall"], df["MinRain"], df["MaxRain"])
    ]
    df["TempDistance"] = [
        bounded_distance(v, lo, hi)
        for v, lo, hi in zip(df["Temperature"], df["MinTemp"], df["MaxTemp"])
    ]
    df["AreaLog"] = np.log1p(pd.to_numeric(df["Area"], errors="coerce").fillna(0).clip(lower=0))
    return df


def write_json(path: Path, payload: dict[str, Any] | list[Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, indent=2, sort_keys=True), encoding="utf-8")


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))
