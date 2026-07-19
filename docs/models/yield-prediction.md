# Yield Prediction Module PRD

## Status and Ownership

- Module ID: M2 / `YIELD_PREDICTION`
- Suggested owner: yield ML engineer, with data engineer and agronomy reviewer
- Input schema: `contracts/json-schema/module-inputs/yield-prediction-input.schema.json`
- Output schema: `contracts/json-schema/module-outputs/yield-prediction-output.schema.json`
- Fixtures: `mocks/model-inputs/yield-prediction-input.json`, `mocks/model-outputs/yield-prediction-output.json`

## Product Question

For the selected crop, season, district, and available farm context, what yield per hectare and total harvest range can the farmer reasonably expect?

## Product Positioning

The public-data MVP is a **regional yield baseline adjusted with farm context**, not a plot-precision forecast. The UI and explainability engine must preserve that distinction.

## Goals

- Predict lower, expected, and upper yield per hectare.
- Convert to total yield only when farm area is available or an explicit assumption is stated.
- Compare with the recent district baseline.
- Quantify interval coverage and confidence honestly.

## Non-Goals

- Exact plot yield without farm-level observations.
- In-season satellite monitoring or disease-loss estimation in the MVP.
- Using the market price as a yield feature.

## Inputs and Features

### Compulsory

- Selected crop ID/name.
- District, agro-climatic zone, season and observation date.
- Historical district crop area, production and derived yield.
- Historical seasonal rainfall/temperature and current seasonal outlook.
- Estimated soil and terrain properties with source confidence.
- Regional drought/water stress.

### Optional

- Farm area.
- Soil Health Card values.
- Water source/reliability and irrigation method.
- Previous crop, previous yield and yield series.
- Farmer-reported major problems and practices.
- Target or current crop stage only when an in-season version is introduced.

## Dataset Plan

| Dataset/source | Raw fields | Use |
| --- | --- | --- |
| DES APY/data.gov.in/UPAg | State, district, crop, season, year, area hectares, production tonnes | Target construction and district baseline |
| IMD historical/seasonal products | Rainfall, temperature, extreme/monsoon signals | India-specific climate features |
| NASA POWER Daily API | Rainfall, min/max/mean temperature, humidity, radiation, wind | Reproducible historical point/grid features |
| ERA5-Land | Precipitation, temperature, soil moisture layers, evaporation/runoff | Historical fallback and water-balance features |
| SoilGrids/BHOOMI | Soil pH, OC, texture, depth, CEC, terrain, uncertainty | Slowly changing spatial features |
| Farmer profile | Farm area, prior yield, irrigation, measured soil, constraints | Runtime adjustments and future consented training data |

## Target Construction

```text
yieldKgHa = productionTonnes * 1000 / areaHectares
```

Reject or flag records with missing/zero area, impossible units, administrative mismatch, or implausible yield after crop-specific review. Keep the original area/production fields and source release alongside the derived target.

Recommended training grain: `district x crop x season x year`. If crop-cutting experiment or farm-level data later becomes available, create a separate model/version rather than silently mixing granularities.

## Recommended Model Approach

### Required baseline

- Median yield for `district x crop x season` over the previous 3-5 available years.
- Back off to state-crop-season median when district history is sparse.
- Apply no farm adjustment unless an optional value is supplied.

### MVP candidate

- Separate LightGBM/CatBoost regressor per crop when enough rows exist, or one shared crop-aware model with crop as categorical feature.
- Train on `log1p(yieldKgHa)` if residuals are strongly skewed, then apply bias-aware inverse transformation.
- Produce intervals using quantile regression models (for example 0.10/0.50/0.90) or split conformal prediction around the point model.
- Apply a transparent farm-adjustment layer for measured soil, irrigation reliability, and prior farm yield; cap adjustments to agronomist-approved bounds.

Do not use LSTM/Transformers for a short annual district panel. They add complexity without enough temporal observations per district/crop.

## Feature Engineering

- Lagged district yield: 1-year lag, 3/5-year rolling median and variability.
- Seasonal weather totals and anomalies aligned to crop calendar, not calendar year.
- Rainfall distribution: wet days, longest dry spell, heavy-rain days where available.
- Growing-degree days and temperature stress days.
- Soil moisture/ET anomaly and drought status.
- Soil/terrain static features and source-quality indicators.
- Irrigation availability and prior farm yield adjustment features.
- District/crop/season categorical IDs with boundary vintage.

Never include current-year production/area or future weather beyond the prediction issue date.

## Validation Design

- Primary split: rolling-origin time validation; newest complete year is untouched test data.
- Geography stress test: leave-one-district-out for selected districts where sample size permits.
- Baseline and model must use identical folds.
- Evaluate Location Profile and Smart Profile separately.
- Report crop/district/season slices and performance by data completeness.

Random row splitting is prohibited because adjacent years and the same district would leak into train and test.

## Metrics and Success Criteria

| Metric | Purpose | MVP target |
| --- | --- | --- |
| MAE in kg/ha | Farmer-readable point error | >= 10% improvement over trailing-median baseline, or baseline remains production model |
| WMAPE | Scale-aware aggregate error | Report by crop; lower than baseline |
| Median absolute percentage error | Robust relative error | Report only where actual yield is non-zero |
| 80% interval coverage | Uncertainty validity | 0.75-0.90 on held-out data |
| Mean interval width | Usefulness of intervals | Narrower than naive historical interval at comparable coverage |
| District-direction accuracy | Above/below recent baseline | >= 65% where sample size permits |
| Schema validity | Integration | 100% |

Do not ship an ML model that fails to beat the trailing-median baseline. A transparent baseline with honest intervals is acceptable for the hackathon.

## Output Requirements

- `prediction.yieldKgPerHa`: coherent lower <= expected <= upper, unit `kg/ha`.
- `prediction.totalYieldKg`: same range scaled by actual area when available; otherwise `null` with a farm-area data gap.
- `districtComparison`: recent district average and percent delta.
- Shared confidence, evidence, warnings, assumptions, and data gaps.

Evidence should name the baseline, weather anomaly, farm-history adjustment, irrigation signal, and major uncertainty drivers. If area is unavailable, the service must return `totalYieldKg: null`, `partial` status, and an explicit farm-area data gap; it must not silently assume a farm size.

## Confidence Policy

Reduce confidence for sparse district history, administrative remapping, stale/incomplete climate features, location-estimated soil, missing farm area, and prediction outside training support. Prior farm yield only increases confidence when the crop/unit/year is credible.

Out-of-distribution checks should compare feature ranges and categorical coverage against training metadata. Unsupported crop IDs return the shared validation error.

## Acceptance Criteria

- Selected crop exists in the supported catalog.
- Lower/expected/upper ranges are ordered and non-negative.
- Total yield is mathematically consistent with area and per-hectare range.
- District baseline uses only information available before prediction time.
- Every prediction identifies model/data version and cutoff date.
- Location-only output visibly reports regional-model limitations.
- Smart Profile prior yield/water inputs produce bounded, tested adjustments.
- The candidate model is benchmarked against trailing median on temporal holdouts.

## Monitoring

- Input drift, missingness and out-of-range rates.
- Prediction distribution by crop/district/season.
- Interval width and confidence distribution.
- Delayed actual-versus-predicted metrics when official releases arrive.
- Farm outcome monitoring only with explicit consent and unit verification.

## Delivery Plan

### Hackathon

- Clean APY table for selected crops/districts.
- Crop-calendar-aligned historical weather features.
- Trailing-median baseline plus optional gradient-boosted model.
- Quantile or historical intervals.
- Contract-valid inference endpoint.

### Pilot

- Better crop-cutting/farm outcomes, calibrated conformal intervals, satellite vegetation features, and in-season updates.

## Team Deliverables

- Versioned cleaned target table and data-quality report.
- Reproducible weather/soil join pipeline.
- Leakage-safe split manifest.
- Baseline/model evaluation notebook or report.
- Model artifact, feature manifest, and model card.
- Inference service and contract tests.

## References

- [DES district crop statistics](https://www.data.gov.in/catalog/district-wise-season-wise-crop-production-statistics-0)
- [NASA POWER Daily API](https://power.larc.nasa.gov/docs/services/api/temporal/daily/)
- [ERA5-Land](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land)
- [Dataset catalog](../datasets/DATASET-CATALOG.md)
