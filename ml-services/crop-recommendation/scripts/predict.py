from __future__ import annotations

import argparse
import json
from pathlib import Path

import pandas as pd
from catboost import CatBoostClassifier, Pool

from common import (
    CATEGORICAL_FEATURES,
    MODELS_DIR,
    REQ_PATH,
    SOIL_CACHE_PATH,
    add_engineered_features,
    clean_text,
    load_crop_requirements,
    read_json,
)
from train import AREA_DEFAULTS_PATH, DISTRICT_DEFAULTS_PATH, FEATURE_COLUMNS_PATH, MODEL_PATH


def _global_soil_defaults(defaults: dict) -> dict:
    rows = list(defaults.values())
    frame = pd.DataFrame(rows)
    result = {}
    for col in ["SoilPH", "OrganicCarbon", "Clay", "Sand"]:
        result[col] = float(pd.to_numeric(frame[col], errors="coerce").median())
    return result


def _fill_soil_defaults(result: dict, global_soil: dict) -> dict:
    result = dict(result)
    for col in ["SoilPH", "OrganicCarbon", "Clay", "Sand"]:
        value = pd.to_numeric(pd.Series([result.get(col)]), errors="coerce").iloc[0]
        result[col] = float(value) if pd.notna(value) else global_soil[col]
    return result


def _lookup_district_defaults(district: str, state: str | None, soil_ph: float) -> dict:
    defaults = read_json(DISTRICT_DEFAULTS_PATH)
    global_soil = _global_soil_defaults(defaults)
    if district in defaults and (state is None or defaults[district]["State"].casefold() == state.casefold()):
        return _fill_soil_defaults(defaults[district], global_soil)
    matches = [
        value for key, value in defaults.items()
        if key.casefold() == district.casefold() and (state is None or value["State"].casefold() == state.casefold())
    ]
    if matches:
        return _fill_soil_defaults(matches[0], global_soil)
    if SOIL_CACHE_PATH.exists():
        soil = pd.read_csv(SOIL_CACHE_PATH)
        soil_matches = soil[soil["District"].astype(str).str.casefold() == district.casefold()]
        if state is not None:
            soil_matches = soil_matches[soil_matches["State"].astype(str).str.casefold() == state.casefold()]
        if not soil_matches.empty:
            row = soil_matches.iloc[0].to_dict()
            result = {
                "State": clean_text(state or row["State"]),
                "SoilPH": soil_ph,
                "OrganicCarbon": row.get("OrganicCarbon"),
                "Clay": row.get("Clay"),
                "Sand": row.get("Sand"),
            }
            return _fill_soil_defaults(result, global_soil)
    raise ValueError(f"District '{district}' was not found in saved training defaults.")


def _area_for(area_defaults: dict, district: str, season: str, crop: str, area: float | None) -> float:
    if area is not None:
        return float(area)
    key = f"{district}|{season}|{crop}"
    if key in area_defaults["by_district_season_crop"]:
        return float(area_defaults["by_district_season_crop"][key])
    if crop in area_defaults["by_crop"]:
        return float(area_defaults["by_crop"][crop])
    return float(area_defaults["global_median_area"])


def predict_top_crops(
    district: str,
    season: str,
    rainfall: float,
    temperature: float,
    soil_ph: float,
    state: str | None = None,
    area: float | None = None,
    top_k: int = 5,
) -> list[dict]:
    district = clean_text(district)
    season = clean_text(season)
    defaults = _lookup_district_defaults(district, state, soil_ph)
    state_name = clean_text(state or defaults["State"])
    area_defaults = read_json(AREA_DEFAULTS_PATH)
    feature_columns = read_json(FEATURE_COLUMNS_PATH)
    req = load_crop_requirements()

    rows = []
    for crop_req in req.itertuples(index=False):
        crop = crop_req.Crop
        rows.append(
            {
                "State": state_name,
                "District": district,
                "Season": season,
                "Crop": crop,
                "Rainfall": float(rainfall),
                "Temperature": float(temperature),
                "SoilPH": float(soil_ph),
                "OrganicCarbon": float(defaults["OrganicCarbon"]),
                "Clay": float(defaults["Clay"]),
                "Sand": float(defaults["Sand"]),
                "Area": _area_for(area_defaults, district, season, crop, area),
                "MinPH": crop_req.MinPH,
                "MaxPH": crop_req.MaxPH,
                "MinRain": crop_req.MinRain,
                "MaxRain": crop_req.MaxRain,
                "MinTemp": crop_req.MinTemp,
                "MaxTemp": crop_req.MaxTemp,
                "Duration": crop_req.Duration,
            }
        )
    df = add_engineered_features(pd.DataFrame(rows))
    for col in CATEGORICAL_FEATURES:
        df[col] = df[col].astype(str)
    model = CatBoostClassifier()
    model.load_model(MODEL_PATH)
    cat_features = [feature_columns.index(c) for c in CATEGORICAL_FEATURES if c in feature_columns]
    pool = Pool(df[feature_columns], cat_features=cat_features)
    probs = model.predict_proba(pool)[:, 1]
    result = (
        pd.DataFrame({"crop": df["Crop"], "score": probs})
        .sort_values("score", ascending=False)
        .head(top_k)
    )
    return [{"crop": row.crop, "score": round(float(row.score), 4)} for row in result.itertuples(index=False)]


def main() -> None:
    parser = argparse.ArgumentParser(description="Predict top crop recommendations for a district and season.")
    parser.add_argument("--district", required=True)
    parser.add_argument("--season", required=True)
    parser.add_argument("--rainfall", required=True, type=float)
    parser.add_argument("--temperature", required=True, type=float)
    parser.add_argument("--soil-ph", required=True, type=float)
    parser.add_argument("--state", default=None, help="Optional disambiguation for duplicate district names.")
    parser.add_argument("--area", default=None, type=float, help="Optional cultivated area override.")
    parser.add_argument("--top-k", default=5, type=int)
    args = parser.parse_args()
    print(
        json.dumps(
            predict_top_crops(
                district=args.district,
                season=args.season,
                rainfall=args.rainfall,
                temperature=args.temperature,
                soil_ph=args.soil_ph,
                state=args.state,
                area=args.area,
                top_k=args.top_k,
            ),
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
