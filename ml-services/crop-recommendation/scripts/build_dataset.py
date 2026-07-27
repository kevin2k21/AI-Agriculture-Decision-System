from __future__ import annotations

import argparse

import pandas as pd

from common import (
    DATASET_PATH,
    PRODUCTION_PATH,
    SOIL_CACHE_PATH,
    WEATHER_CACHE_PATH,
    add_engineered_features,
    clean_text,
    ensure_dirs,
    key_text,
    load_crop_requirements,
    parse_year_start,
)
from fetch_soil import build_soil_cache
from fetch_weather import build_weather_cache


OUTPUT_COLUMNS = [
    "State",
    "District",
    "Year",
    "Season",
    "Crop",
    "Rainfall",
    "Temperature",
    "SoilPH",
    "OrganicCarbon",
    "Clay",
    "Sand",
    "Area",
    "Production",
    "Yield",
    "MinPH",
    "MaxPH",
    "MinRain",
    "MaxRain",
    "MinTemp",
    "MaxTemp",
    "Duration",
    "PHDistance",
    "RainDistance",
    "TempDistance",
    "AreaLog",
    "Suitable",
    "YearRaw",
]


def build_dataset(fetch_missing: bool = True, sleep_seconds: float = 1.0) -> pd.DataFrame:
    ensure_dirs()
    if fetch_missing:
        build_weather_cache(sleep_seconds=sleep_seconds)
        build_soil_cache(sleep_seconds=sleep_seconds)
    if not WEATHER_CACHE_PATH.exists():
        raise FileNotFoundError(f"Missing {WEATHER_CACHE_PATH}. Run scripts/fetch_weather.py first.")
    if not SOIL_CACHE_PATH.exists():
        raise FileNotFoundError(f"Missing {SOIL_CACHE_PATH}. Run scripts/fetch_soil.py first.")

    prod = pd.read_csv(PRODUCTION_PATH)
    prod = prod.rename(columns={c: clean_text(c) for c in prod.columns})
    prod["State"] = prod["State"].map(clean_text)
    prod["District"] = prod["District"].map(clean_text)
    prod["Season"] = prod["Season"].map(clean_text)
    prod["Crop"] = prod["Crop"].map(clean_text)
    prod["YearRaw"] = prod["Year"]
    prod["Year"] = prod["Year"].map(parse_year_start)
    for col in ["Area", "Production", "Yield"]:
        prod[col] = pd.to_numeric(prod[col], errors="coerce")
    prod = prod.dropna(subset=["State", "District", "Season", "Crop", "Year", "Area", "Yield"])
    prod["Year"] = prod["Year"].astype(int)
    prod["state_key"] = prod["State"].map(key_text)
    prod["district_key"] = prod["District"].map(key_text)
    prod["crop_key"] = prod["Crop"].map(key_text)

    req = load_crop_requirements()
    df = prod.merge(req, on="crop_key", suffixes=("", "_req"), how="inner")
    df["Crop"] = df["Crop_req"]
    df = df.drop(columns=["Crop_req"])

    weather = pd.read_csv(WEATHER_CACHE_PATH)
    soil = pd.read_csv(SOIL_CACHE_PATH)
    df = df.merge(
        weather[["state_key", "district_key", "Year", "Rainfall", "Temperature"]],
        on=["state_key", "district_key", "Year"],
        how="left",
    )
    df = df.merge(
        soil[["state_key", "district_key", "SoilPH", "OrganicCarbon", "Clay", "Sand"]],
        on=["state_key", "district_key"],
        how="left",
    )

    numeric_cols = [
        "Rainfall",
        "Temperature",
        "SoilPH",
        "OrganicCarbon",
        "Clay",
        "Sand",
        "Area",
        "Production",
        "Yield",
        "MinPH",
        "MaxPH",
        "MinRain",
        "MaxRain",
        "MinTemp",
        "MaxTemp",
        "Duration",
    ]
    for col in numeric_cols:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    df = df.dropna(subset=["Rainfall", "Temperature", "SoilPH", "OrganicCarbon", "Clay", "Sand"])
    medians = df.groupby("Crop")["Yield"].transform("median")
    df["Suitable"] = (df["Yield"] >= medians).astype(int)
    df = add_engineered_features(df)
    df = df[OUTPUT_COLUMNS].sort_values(["Year", "State", "District", "Season", "Crop"])
    df.to_csv(DATASET_PATH, index=False)
    return df


def main() -> None:
    parser = argparse.ArgumentParser(description="Build the crop recommendation training dataset.")
    parser.add_argument("--no-fetch", action="store_true", help="Use existing weather/soil caches only.")
    parser.add_argument("--sleep-seconds", type=float, default=1.0)
    args = parser.parse_args()
    df = build_dataset(fetch_missing=not args.no_fetch, sleep_seconds=args.sleep_seconds)
    print(f"Wrote {len(df)} rows to {DATASET_PATH}")


if __name__ == "__main__":
    main()
