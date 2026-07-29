from __future__ import annotations

import argparse
import json
from pathlib import Path
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

import numpy as np
import pandas as pd
import requests

from common import (
    API_CACHE_DIR,
    LOCATION_CACHE_PATH,
    PRODUCTION_PATH,
    SOIL_CACHE_PATH,
    clean_text,
    ensure_dirs,
    key_text,
    load_crop_requirements,
)
from fetch_weather import ensure_locations


SOILGRIDS_URL = "https://rest.isric.org/soilgrids/v2.0/properties/query"


def _raw_soil_path(state_key: str, district_key: str) -> Path:
    safe = f"{state_key}_{district_key}".replace(" ", "_").replace("/", "_")
    return API_CACHE_DIR / "soil" / f"{safe}.json"


def fetch_soilgrids(lat: float, lon: float, raw_path: Path, retries: int = 6) -> dict:
    if raw_path.exists():
        return json.loads(raw_path.read_text(encoding="utf-8"))
    raw_path.parent.mkdir(parents=True, exist_ok=True)
    params = {
        "lon": lon,
        "lat": lat,
        "property": ["phh2o", "ocd", "clay", "sand"],
        "depth": "0-5cm",
        "value": "mean",
    }
    last_error = None
    for attempt in range(retries):
        try:
            response = requests.get(SOILGRIDS_URL, params=params, timeout=45)
            if response.status_code == 429:
                wait_seconds = int(response.headers.get("Retry-After", "45"))
                print(f"SoilGrids rate limit for {lat:.3f},{lon:.3f}; waiting {wait_seconds}s...", flush=True)
                time.sleep(wait_seconds)
                continue
            response.raise_for_status()
            payload = response.json()
            raw_path.write_text(json.dumps(payload), encoding="utf-8")
            return payload
        except requests.RequestException as exc:
            last_error = exc
            time.sleep(5 * (attempt + 1))
    raise RuntimeError(f"SoilGrids request failed for {lat}, {lon}: {last_error}")


def _extract_property(payload: dict, prop: str) -> float:
    layers = payload.get("properties", {}).get("layers", [])
    for layer in layers:
        if layer.get("name") != prop:
            continue
        depths = layer.get("depths", [])
        values = []
        for depth in depths:
            mean = depth.get("values", {}).get("mean")
            if mean is not None:
                values.append(float(mean))
        if values:
            value = float(np.mean(values))
            if prop == "phh2o":
                value = value / 10.0
            return value
    return np.nan


def _soil_row(loc) -> dict:
    raw_path = _raw_soil_path(loc.state_key, loc.district_key)
    payload = fetch_soilgrids(loc.latitude, loc.longitude, raw_path)
    return {
        "State": loc.State,
        "District": loc.District,
        "state_key": loc.state_key,
        "district_key": loc.district_key,
        "latitude": loc.latitude,
        "longitude": loc.longitude,
        "SoilPH": _extract_property(payload, "phh2o"),
        "OrganicCarbon": _extract_property(payload, "ocd"),
        "Clay": _extract_property(payload, "clay"),
        "Sand": _extract_property(payload, "sand"),
    }


def build_soil_cache(sleep_seconds: float = 1.0, max_workers: int = 2) -> pd.DataFrame:
    ensure_dirs()
    prod = pd.read_csv(PRODUCTION_PATH, usecols=["State", "District", "Crop"])
    req = load_crop_requirements()
    prod["crop_key"] = prod["Crop"].map(key_text)
    prod = prod[prod["crop_key"].isin(set(req["crop_key"]))]
    districts = prod[["State", "District"]].drop_duplicates().copy()
    districts["State"] = districts["State"].map(clean_text)
    districts["District"] = districts["District"].map(clean_text)
    locations = ensure_locations(districts, sleep_seconds=sleep_seconds)
    cached = pd.read_csv(SOIL_CACHE_PATH) if SOIL_CACHE_PATH.exists() else pd.DataFrame()
    known = set()
    if not cached.empty:
        known = {(r.state_key, r.district_key) for r in cached.itertuples(index=False)}

    pending = [loc for loc in locations.itertuples(index=False) if (loc.state_key, loc.district_key) not in known]
    new_rows = []
    completed = 0
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        futures = {executor.submit(_soil_row, loc): loc for loc in pending}
        for future in as_completed(futures):
            row = future.result()
            new_rows.append(row)
            completed += 1
            known.add((row["state_key"], row["district_key"]))
            if len(new_rows) >= 50:
                print(f"Fetched soil summaries for {completed}/{len(pending)} pending districts...", flush=True)
                cached = pd.concat([cached, pd.DataFrame(new_rows)], ignore_index=True)
                cached = cached.drop_duplicates(["state_key", "district_key"], keep="last")
                cached.to_csv(SOIL_CACHE_PATH, index=False)
                new_rows = []
    if new_rows:
        cached = pd.concat([cached, pd.DataFrame(new_rows)], ignore_index=True)
    cached = cached.drop_duplicates(["state_key", "district_key"], keep="last")
    cached.to_csv(SOIL_CACHE_PATH, index=False)
    return cached


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch SoilGrids district soil features.")
    parser.add_argument("--sleep-seconds", type=float, default=1.0, help="Delay after each geocoding request.")
    parser.add_argument("--max-workers", type=int, default=2)
    args = parser.parse_args()
    cache = build_soil_cache(sleep_seconds=args.sleep_seconds, max_workers=args.max_workers)
    print(f"Wrote {len(cache)} rows to {SOIL_CACHE_PATH}")


if __name__ == "__main__":
    main()
