from __future__ import annotations

import argparse
import json
import re
import time
from pathlib import Path

import numpy as np
import pandas as pd
import requests

from common import (
    API_CACHE_DIR,
    LOCATION_CACHE_PATH,
    PRODUCTION_PATH,
    WEATHER_CACHE_PATH,
    clean_text,
    ensure_dirs,
    key_text,
    load_crop_requirements,
    parse_year_start,
)


NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
NASA_MONTHLY_URL = "https://power.larc.nasa.gov/api/temporal/monthly/point"
USER_AGENT = "agri-model-training/1.0 (crop recommendation research)"
PUBLIC_DISTRICT_COORDS_URL = (
    "https://gist.githubusercontent.com/meghamodi/6a49554f26b3d5b7097a9f08841e4241/raw/"
    "Districtwise_India.csv"
)


def _load_locations() -> pd.DataFrame:
    if LOCATION_CACHE_PATH.exists():
        return pd.read_csv(LOCATION_CACHE_PATH)
    return pd.DataFrame(columns=["State", "District", "state_key", "district_key", "latitude", "longitude"])


def _save_locations(locations: pd.DataFrame) -> None:
    locations.to_csv(LOCATION_CACHE_PATH, index=False)


def _bootstrap_public_locations(districts: pd.DataFrame, locations: pd.DataFrame) -> pd.DataFrame:
    raw_path = API_CACHE_DIR / "district_coordinates_public.txt"
    if raw_path.exists():
        text = raw_path.read_text(encoding="utf-8")
    else:
        raw_path.parent.mkdir(parents=True, exist_ok=True)
        response = requests.get(PUBLIC_DISTRICT_COORDS_URL, headers={"User-Agent": USER_AGENT}, timeout=60)
        response.raise_for_status()
        text = response.text
        raw_path.write_text(text, encoding="utf-8")

    state_by_code = {}
    public_rows = []
    for line in text.splitlines():
        parts = line.strip().split()
        if len(parts) < 8 or parts[0] == "SlNo":
            continue
        try:
            lat = float(parts[-2])
            lon = float(parts[-1])
        except ValueError:
            continue
        district_key_idx = next((i for i, value in enumerate(parts) if re.match(r"^[A-Z]{2}_.+", value)), None)
        if district_key_idx is None or district_key_idx < 4:
            continue
        state_code = parts[2]
        state = " ".join(parts[3:district_key_idx])
        if state_code != "0":
            state_by_code[state_code] = state
        elif state_code in state_by_code:
            state = state_by_code[state_code]
        district = parts[district_key_idx].split("_", 1)[1].replace("_", " ")
        if district.lower() in {"unassigned", "other state", "foreign evacuees", "airport quarantine"}:
            continue
        public_rows.append(
            {
                "State": clean_text(state),
                "District": clean_text(district),
                "state_key": key_text(state),
                "district_key": key_text(district),
                "latitude": lat,
                "longitude": lon,
            }
        )
    if not public_rows:
        return locations

    public_df = pd.DataFrame(public_rows).drop_duplicates(["state_key", "district_key"], keep="last")
    needed = districts.copy()
    needed["state_key"] = needed["State"].map(key_text)
    needed["district_key"] = needed["District"].map(key_text)
    existing = set()
    if not locations.empty:
        existing = {(row.state_key, row.district_key) for row in locations.itertuples(index=False)}
    matched = needed.merge(
        public_df[["state_key", "district_key", "latitude", "longitude"]],
        on=["state_key", "district_key"],
        how="inner",
    )
    matched = matched[~matched.apply(lambda r: (r["state_key"], r["district_key"]) in existing, axis=1)]
    if matched.empty:
        return locations
    matched = matched[["State", "District", "state_key", "district_key", "latitude", "longitude"]]
    locations = pd.concat([locations, matched], ignore_index=True)
    locations = locations.drop_duplicates(["state_key", "district_key"], keep="last")
    _save_locations(locations)
    print(f"Bootstrapped {len(matched)} district centroids from public cached coordinates.", flush=True)
    return locations


def geocode_district(state: str, district: str, session: requests.Session, sleep_seconds: float) -> tuple[float, float]:
    queries = [
        f"{district} district, {state}, India",
        f"{district}, {state}, India",
        f"{state}, India",
    ]
    for query in queries:
        params = {"q": query, "format": "jsonv2", "limit": 1}
        response = session.get(
            NOMINATIM_URL,
            params=params,
            headers={"User-Agent": USER_AGENT},
            timeout=30,
        )
        if response.status_code == 429:
            retry_after = int(response.headers.get("Retry-After", "60"))
            print(f"Rate limited by geocoder; waiting {retry_after} seconds...", flush=True)
            time.sleep(retry_after)
            response = session.get(
                NOMINATIM_URL,
                params=params,
                headers={"User-Agent": USER_AGENT},
                timeout=30,
            )
        response.raise_for_status()
        payload = response.json()
        time.sleep(sleep_seconds)
        if payload:
            return float(payload[0]["lat"]), float(payload[0]["lon"])
    raise RuntimeError(f"No centroid found for {district}, {state}")


def ensure_locations(districts: pd.DataFrame, sleep_seconds: float) -> pd.DataFrame:
    locations = _load_locations()
    locations = _bootstrap_public_locations(districts, locations)
    known = {(row.state_key, row.district_key) for row in locations.itertuples(index=False)}
    session = requests.Session()
    new_rows = []
    for row in districts.itertuples(index=False):
        state_key = key_text(row.State)
        district_key = key_text(row.District)
        if (state_key, district_key) in known:
            continue
        lat, lon = geocode_district(row.State, row.District, session, sleep_seconds)
        new_rows.append(
            {
                "State": row.State,
                "District": row.District,
                "state_key": state_key,
                "district_key": district_key,
                "latitude": lat,
                "longitude": lon,
            }
        )
        known.add((state_key, district_key))
        if len(new_rows) % 25 == 0:
            print(f"Geocoded {len(new_rows)} new district centroids...", flush=True)
            _save_locations(pd.concat([locations, pd.DataFrame(new_rows)], ignore_index=True))
    if new_rows:
        locations = pd.concat([locations, pd.DataFrame(new_rows)], ignore_index=True)
        _save_locations(locations)
    return locations


def _raw_weather_path(state_key: str, district_key: str, start_year: int, end_year: int) -> Path:
    safe = f"{state_key}_{district_key}_{start_year}_{end_year}".replace(" ", "_").replace("/", "_")
    return API_CACHE_DIR / "weather" / f"{safe}.json"


def fetch_nasa_monthly(lat: float, lon: float, start_year: int, end_year: int, raw_path: Path) -> dict:
    if raw_path.exists():
        return json.loads(raw_path.read_text(encoding="utf-8"))
    raw_path.parent.mkdir(parents=True, exist_ok=True)
    params = {
        "parameters": "T2M,PRECTOTCORR",
        "community": "AG",
        "longitude": lon,
        "latitude": lat,
        "start": start_year,
        "end": end_year,
        "format": "JSON",
    }
    response = requests.get(NASA_MONTHLY_URL, params=params, timeout=60)
    response.raise_for_status()
    payload = response.json()
    raw_path.write_text(json.dumps(payload), encoding="utf-8")
    return payload


def summarize_annual(payload: dict) -> pd.DataFrame:
    params = payload.get("properties", {}).get("parameter", {})
    temp = params.get("T2M", {})
    rain = params.get("PRECTOTCORR", {})
    years = sorted({int(str(k)[:4]) for k in set(temp) | set(rain) if str(k).isdigit() and len(str(k)) >= 6})
    rows = []
    for year in years:
        temp_vals = [float(v) for k, v in temp.items() if str(k).startswith(str(year)) and float(v) > -900]
        rain_vals = [float(v) for k, v in rain.items() if str(k).startswith(str(year)) and float(v) > -900]
        if temp_vals or rain_vals:
            rows.append(
                {
                    "Year": year,
                    "Temperature": float(np.mean(temp_vals)) if temp_vals else np.nan,
                    "Rainfall": float(np.sum(rain_vals)) if rain_vals else np.nan,
                }
            )
    return pd.DataFrame(rows)


def build_weather_cache(sleep_seconds: float = 1.0) -> pd.DataFrame:
    ensure_dirs()
    prod = pd.read_csv(PRODUCTION_PATH, usecols=["State", "District", "Crop", "Year"])
    req = load_crop_requirements()
    prod["crop_key"] = prod["Crop"].map(key_text)
    prod = prod[prod["crop_key"].isin(set(req["crop_key"]))]
    prod["Year"] = prod["Year"].map(parse_year_start)
    prod = prod.dropna(subset=["Year"])
    prod["Year"] = prod["Year"].astype(int)
    prod["state_key"] = prod["State"].map(key_text)
    prod["district_key"] = prod["District"].map(key_text)
    districts = prod[["State", "District"]].drop_duplicates().copy()
    districts["State"] = districts["State"].map(clean_text)
    districts["District"] = districts["District"].map(clean_text)
    locations = ensure_locations(districts, sleep_seconds=sleep_seconds)
    start_year, end_year = int(prod["Year"].min()), int(prod["Year"].max())

    cached = pd.read_csv(WEATHER_CACHE_PATH) if WEATHER_CACHE_PATH.exists() else pd.DataFrame()
    cache_keys = set()
    if not cached.empty:
        cache_keys = {(r.state_key, r.district_key, int(r.Year)) for r in cached.itertuples(index=False)}

    years_by_district = {
        key: set(group["Year"].astype(int))
        for key, group in prod.groupby(["state_key", "district_key"])
    }
    new_rows = []
    for loc in locations.itertuples(index=False):
        years_needed = years_by_district.get((loc.state_key, loc.district_key), set())
        if years_needed and all((loc.state_key, loc.district_key, int(y)) in cache_keys for y in years_needed):
            continue
        raw_path = _raw_weather_path(loc.state_key, loc.district_key, start_year, end_year)
        payload = fetch_nasa_monthly(loc.latitude, loc.longitude, start_year, end_year, raw_path)
        annual = summarize_annual(payload)
        for annual_row in annual.itertuples(index=False):
            new_rows.append(
                {
                    "State": loc.State,
                    "District": loc.District,
                    "state_key": loc.state_key,
                    "district_key": loc.district_key,
                    "Year": int(annual_row.Year),
                    "latitude": loc.latitude,
                    "longitude": loc.longitude,
                    "Rainfall": annual_row.Rainfall,
                    "Temperature": annual_row.Temperature,
                }
            )
        if len(new_rows) >= 500:
            print(f"Fetched weather summaries for {len(new_rows)} district-year rows...", flush=True)
            cached = pd.concat([cached, pd.DataFrame(new_rows)], ignore_index=True)
            cached = cached.drop_duplicates(["state_key", "district_key", "Year"], keep="last")
            cached.to_csv(WEATHER_CACHE_PATH, index=False)
            new_rows = []
    if new_rows:
        cached = pd.concat([cached, pd.DataFrame(new_rows)], ignore_index=True)
    cached = cached.drop_duplicates(["state_key", "district_key", "Year"], keep="last")
    cached.to_csv(WEATHER_CACHE_PATH, index=False)
    return cached


def main() -> None:
    parser = argparse.ArgumentParser(description="Fetch NASA POWER annual rainfall and temperature by district.")
    parser.add_argument("--sleep-seconds", type=float, default=1.0, help="Delay after each geocoding request.")
    args = parser.parse_args()
    cache = build_weather_cache(sleep_seconds=args.sleep_seconds)
    print(f"Wrote {len(cache)} rows to {WEATHER_CACHE_PATH}")


if __name__ == "__main__":
    main()
