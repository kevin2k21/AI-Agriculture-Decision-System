# Crop Recommendation Service

The first implementation is a deterministic, versioned weighted-rule baseline.
It consumes the canonical farm profile, filters unsupported or constrained
crops, and ranks the remaining catalog using agronomic compatibility, regional
performance, water compatibility, affordability, market availability, and
explicit farmer preference.

The baseline returns contract-valid confidence, evidence, warnings, assumptions,
and data gaps. Pinned operational weather causes a partial response and a
high-severity warning.

The initial thresholds are explicitly marked
`PENDING_AGRONOMIST_REVIEW`. They are suitable for integration development, not
farmer-facing production decisions. Every response carries this warning until a
qualified Tamil Nadu agronomist approves a versioned rule set.

- `crop-rules.mjs`: Tamil Nadu MVP crop requirements and scoring configuration
- `service.mjs`: filtering, scoring, ranking, evidence, and contract validation

Implementation PRD: `docs/models/crop-recommendation.md`.


## Model Input Schema

The exported CatBoost model expects columns listed in `models/feature_columns.json` in the same order. Categorical features are listed in `models/categorical_features.json`.

| Field | Type | Description |
| --- | --- | --- |
| `State` | string | Indian state name. In inference this is inferred from district defaults unless `--state` is provided. |
| `District` | string | District name. |
| `Season` | string | Crop season, for example `Kharif`, `Rabi`, or `Whole Year`. |
| `Crop` | string | Candidate crop from `data/crop-req.csv`. |
| `Rainfall` | number | Annual rainfall in mm. |
| `Temperature` | number | Average annual temperature in Celsius. |
| `SoilPH` | number | Soil pH. |
| `OrganicCarbon` | number | SoilGrids organic carbon density value for the district centroid. |
| `Clay` | number | SoilGrids clay content for the district centroid. |
| `Sand` | number | SoilGrids sand content for the district centroid. |
| `Area` | number | Cultivated area in hectares. In inference this defaults to historical medians unless `--area` is provided. |
| `MinPH`, `MaxPH` | number | Crop pH requirement bounds. |
| `MinRain`, `MaxRain` | number | Crop rainfall requirement bounds. |
| `MinTemp`, `MaxTemp` | number | Crop temperature requirement bounds. |
| `Duration` | number | Crop duration in days. Missing source values are imputed to `-1`. |
| `PHDistance` | number | Distance from soil pH to crop pH range, or `0` inside range. |
| `RainDistance` | number | Distance from rainfall to crop rainfall range, or `0` inside range. |
| `TempDistance` | number | Distance from temperature to crop temperature range, or `0` inside range. |
| `AreaLog` | number | `log(Area + 1)`. |

`Yield` and `Production` are used only to create the `Suitable` training label and are never passed as model inputs. `Year` is used for chronological train/validation/test splitting and is not used at inference.

## Output Schema

`scripts/predict.py` returns a JSON array sorted by descending suitability probability:

| Field | Type | Description |
| --- | --- | --- |
| `crop` | string | Candidate crop name. |
| `score` | number | CatBoost probability that the candidate row is suitable. |
