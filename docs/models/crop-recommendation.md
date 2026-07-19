# Crop Recommendation Module PRD

## Status and Ownership

- Module ID: M1 / `CROP_RECOMMENDATION`
- Suggested owner: crop recommendation ML engineer, paired with agronomy reviewer
- Input schema: `contracts/json-schema/module-inputs/crop-recommendation-input.schema.json`
- Output schema: `contracts/json-schema/module-outputs/crop-recommendation-output.schema.json`
- Fixtures: `mocks/model-inputs/crop-recommendation-input.json`, `mocks/model-outputs/crop-recommendation-output.json`

## Product Question

Which crops from the supported catalog are agronomically suitable, feasible for the farmer, and commercially reasonable for this location and current season?

## User Outcome

Return a ranked shortlist, not a single unquestionable answer. For every crop, show suitability, water compatibility, approximate duration/investment, risk, confidence, and reasons. The location-only path must work; optional farmer data should refine constraints and ranking.

## Goals

- Rank only crops supported across all downstream modules.
- Separate hard feasibility constraints from learned suitability.
- Balance agronomy, regional performance, water, affordability, preference, and market proxy signals.
- Produce evidence that can be faithfully explained.

## Non-Goals

- Exact profit optimization; allocation handles realized selling strategy.
- Field-level disease/pest prediction.
- Generating a complete task calendar.
- Recommending an unsupported crop because a generic training dataset contains it.

## Inputs and Feature Groups

### Compulsory location-derived features

- Location: state, district, agro-climatic zone, elevation, slope, drainage, flood/drought risk.
- Season: current derived season, sowing and harvest windows.
- Soil estimate: class, texture, pH, organic carbon, depth, water holding capacity, salinity; N only when conversion is defensible.
- Climate: current/forecast temperature and rainfall, historical seasonal rainfall/temperature, ET0, seasonal outlook.
- Regional agriculture: dominant crops, crop area/production, district yield baseline and historical risk.
- Market proxy: nearby supported markets and recent crop price availability.
- Water context: groundwater status, drought and water-stress signals.

### Optional farmer features

- Area, crop willingness/exclusions, seeds, maximum duration, risk tolerance.
- Measured Soil Health Card values.
- Water source, reliability and irrigation method.
- Budget, credit and income target.
- Labour and machinery.
- Previous crop, previous yield and known problems.

Optional answers become constraints only when explicitly provided. Missing budget does not mean zero budget.

## Dataset Plan

| Dataset/source | Extract | Training or runtime use |
| --- | --- | --- |
| TNAU crop production/season/variety and contingency references | Supported crop-zone-season combinations, sowing windows, soil/water requirements, crop duration, recommended rotations | Agronomic knowledge table and hard/soft rules |
| DES APY/UPAg | District, crop, season, year, area, production, derived yield | Historical crop success/prevalence labels and regional features |
| IMD + NASA POWER/ERA5-Land | Seasonal rainfall, temperature, extremes, ET/radiation-derived features | Climate suitability and historical-year features |
| SoilGrids/BHOOMI | pH, texture, OC, depth, drainage/terrain, uncertainty | Soil suitability features; runtime estimate fallback |
| AGMARKNET/eNAM | Crop-market coverage, recent modal price trend and freshness | Commercial proxy only; do not use as final profit label |
| Soil Health Card/farmer profile | Measured soil and operational constraints | Runtime personalization; future consented labels |
| Internal crop cost reference | Seed/input/labour ranges, duration, water category | Investment estimate and feasibility rules |

Do not train on popular Kaggle crop-recommendation CSVs as the production source of truth unless provenance, geography, labels, units, and leakage have been independently verified. Most encode synthetic or unclear labels and do not represent Tamil Nadu farm outcomes.

## Training Table

Recommended grain: one row per `district x season x year x crop` for each supported crop.

Candidate target signals:

- `relative_yield = crop_yield / trailing_district_crop_median`.
- `area_share = crop_area / district_total_cropped_area`.
- `production_stability = inverse variability across recent years`.
- Agronomist compatibility label from the crop requirements table.

Create a composite suitability label only with documented weights and agronomy review. Presence/area alone is not proof that a crop is optimal.

## Recommended Decision Pipeline

1. **Catalog filter:** remove crops unavailable in downstream yield/market/advisory references.
2. **Hard constraint filter:** farmer exclusions, impossible sowing window, unavailable seed when explicitly stated, duration/budget limits, severe salinity/water constraints.
3. **Agronomic rule score:** crop requirement ranges versus profile soil/climate/water.
4. **ML regional suitability score:** one-vs-rest LightGBM/CatBoost classifier/regressor per crop or a shared crop-aware model.
5. **Commercial proxy:** recent market availability and price stability, never final allocation revenue.
6. **Weighted ranker:** combine calibrated components and apply risk penalties.
7. **Evidence builder:** output top positive factors, constraints, assumptions, and missing fields.

### MVP baseline

Use a versioned weighted rule score before ML:

```text
0.40 agronomic compatibility
+ 0.20 regional crop performance
+ 0.15 water compatibility
+ 0.10 affordability/resource fit
+ 0.10 market availability proxy
+ 0.05 farmer preference
- risk and data-quality penalties
```

Weights are configuration, not hidden model constants.

### Recommended trained model

- First choice: LightGBM or CatBoost tabular model because data is mixed categorical/numeric and modest in size.
- Output: calibrated suitability probability or bounded score per crop.
- Optional later: LambdaMART/listwise ranking after real farmer choice/outcome labels exist.
- Do not use a neural network or reinforcement learning for the MVP.

## Feature Engineering

- Crop requirement distance: normalized distance of pH, rainfall, temperature, soil depth and salinity from crop ranges.
- Seasonal anomaly: current/forecast values versus 10- or 30-year seasonal norms.
- Yield trend: trailing district median, slope, coefficient of variation.
- Crop rotation: previous-crop compatibility lookup.
- Water sufficiency proxy: rainfall outlook + regional stress + farmer reliability.
- Market coverage: number of supported markets with fresh observations.
- Missingness/source quality: measured vs regional vs gridded indicators.

Avoid future harvest price, future realized yield, or any post-season field in training features.

## Training and Validation

- Split by time: train on earlier years, validate on a later year, test on the newest held-out year.
- Geography stress test: hold out at least one district where coverage permits.
- Fit preprocessing only on training folds.
- Report performance separately for each crop, district, season, and Location/Smart profile level.
- Calibrate scores using isotonic or Platt calibration only on validation data.

## Evaluation Metrics

| Metric | Purpose | MVP target |
| --- | --- | --- |
| Constraint violation rate | Safety/feasibility | 0% on curated acceptance cases |
| Unsupported crop rate | Pipeline consistency | 0% |
| Recall@3 of agronomist-approved crops | Shortlist usefulness | >= 0.85 on expert test set |
| NDCG@3 | Ranking quality | Beat district-season prevalence baseline by >= 10% |
| Brier score/calibration error | Confidence honesty | Better than uncalibrated model; ECE <= 0.10 where sample size permits |
| Output schema pass rate | Integration | 100% |

With weak labels, agronomist-reviewed scenario accuracy is the go/no-go metric; offline ML accuracy alone is insufficient.

## Output Requirements

Return `recommendations[]` with `cropId`, `cropName`, rank, total/agronomic/profitability/water scores, duration, INR investment range, explicit `PER_HECTARE` or `TOTAL_FARM` investment basis, and risk level. Use `TOTAL_FARM` only when farmer area is available. The shared envelope must include confidence, evidence, warnings, assumptions, and data gaps.

Evidence should include canonical source paths and human-usable hints such as soil pH suitability, rainfall deficit, district performance, water reliability, and binding farmer constraints.

## Confidence Policy

- High confidence requires current season context, fresh weather, defensible soil values, regional crop history, and no unresolved hard constraint.
- Location-only outputs can be useful but must be penalized for missing farmer area/water/budget/history.
- A gridded soil estimate must not receive the same confidence as a current Soil Health Card.
- If all crops violate hard constraints, return `partial` with an empty/limited list and actionable data gaps, or a shared error if no meaningful recommendation exists.

## Acceptance Criteria

- Only `supportedCatalog.crops` are returned.
- Ranks are unique and scores remain in 0-1.
- Candidate crop filtering is respected.
- The top crop includes at least two evidence items when data permits.
- No evidence references data absent from the request.
- Location-only and Smart Profile fixtures both produce valid outputs.
- Smart Profile constraints cause deterministic, testable ranking changes.
- Model artifact, feature schema, crop requirement table, and weight configuration are versioned.

## Monitoring

- Input/source missingness and freshness by district.
- Recommendation distribution and unsupported/empty results.
- Score drift by crop/season.
- Farmer override/selection rate once consented feedback exists.
- Realized yield/profit follow-up only as separately consented outcome data.

## Delivery Plan

### Hackathon

- 3-5 crops, 1-3 districts.
- Agronomic crop requirement table and weighted rule baseline.
- Optional gradient-boosted regional suitability model if clean training data is ready.
- Contract-valid endpoint with evidence.

### Pilot

- Agronomist-reviewed labels, calibrated ML score, crop rotation logic, cost updates, feedback loop.

## Team Deliverables

- Versioned crop requirement/cost table and source notes.
- Reproducible training dataset builder.
- Baseline and candidate model evaluation report.
- Serialized model plus preprocessing/feature manifest.
- Prediction service and contract tests.
- Model card documenting geography, crops, label construction, metrics, and limitations.

## References

- [TNAU crop production and varieties](https://agritech.tnau.ac.in/agriculture/crop_production_varieties.html)
- [TNAU zone-wise contingency plan](https://agritech.tnau.ac.in/pdf/SWM25%20Contigencyplan.pdf)
- [DES district crop statistics](https://www.data.gov.in/catalog/district-wise-season-wise-crop-production-statistics-0)
- [Dataset catalog](../datasets/DATASET-CATALOG.md)
