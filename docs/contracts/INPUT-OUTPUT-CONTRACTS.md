# Input and Output Contracts

## Unified Input Model

Every module receives the same `farmProfile` object. Module-specific input fields are added beside it; the canonical profile is never reshaped per model.

The smallest platform entry is latitude, longitude, and the current date. The backend enriches those values into the compulsory profile sections. Farmer answers are stored only under `optionalFarmerProfile`.

```json
{
  "requestId": "req-example-001",
  "farmProfile": {
    "profileId": "farm-profile-001",
    "schemaVersion": "1.0.0",
    "location": {
      "latitude": 10.787,
      "longitude": 79.1378
    },
    "seasonContext": {},
    "supportedCatalog": {},
    "locationDerived": {},
    "optionalFarmerProfile": {},
    "completeness": {}
  }
}
```

The abbreviated objects above are illustrative only. Use the complete fixtures under `mocks/model-inputs/` for executable payloads.

## Compulsory and Optional Meaning

| Contract category | Presence rule | Missing-value rule | Owner |
| --- | --- | --- | --- |
| `location` | Required | Latitude and longitude cannot be null | Frontend/user map pin |
| `seasonContext` | Required | Derivation must report confidence | Backend enrichment |
| `supportedCatalog` | Required | Arrays may be empty only when the deployment supports nothing | Product/backend config |
| `locationDerived.*` | Every group and field required | Use `FieldValue.value: null` plus provenance when unavailable | Backend source adapters |
| `optionalFarmerProfile.*` | Optional | Omit unanswered groups/fields | Frontend and backend |
| `completeness` | Required | Score each downstream use case independently | Backend orchestration |

Structural presence is different from data availability. A compulsory field is guaranteed to have a stable path, but its `FieldValue.value` may be null when a source is unavailable. This lets model code distinguish unavailable data from a broken payload.

## Module Input Summary

| Module | Required beyond `requestId` and `farmProfile` | Optional input | Full request fixture |
| --- | --- | --- | --- |
| Crop Recommendation | None | `candidateCropIds` | `mocks/model-inputs/crop-recommendation-input.json` |
| Yield Prediction | `selectedCrop` | None | `mocks/model-inputs/yield-prediction-input.json` |
| Market Intelligence | `selectedCrop` | `expectedHarvestDate`, `predictedYieldKg` | `mocks/model-inputs/market-intelligence-input.json` |
| Allocation Engine | `selectedCrop`, `yieldPrediction`, `marketIntelligence` | `householdReserveKg` | `mocks/model-inputs/allocation-engine-input.json` |
| Irrigation Advisory | `selectedCrop`, `cropStage` | Farmer water data remains inside the profile | `mocks/model-inputs/irrigation-advisory-input.json` |
| Fertilizer Advisory | `selectedCrop`, `cropStage` | `targetYieldKgHa` | `mocks/model-inputs/fertilizer-advisory-input.json` |
| Explainability Engine | None beyond the base fields | Any of the six upstream module outputs | `mocks/model-inputs/explainability-engine-input.json` |

`selectedCrop` always carries `cropId` and `cropName`. The ID is the stable join key; the name is presentation context. The selected crop must exist in `farmProfile.supportedCatalog.crops`.

## Shared Successful Output Envelope

Every normal module response contains:

| Field | Purpose |
| --- | --- |
| `meta` | Correlation ID, `success` or `partial` status, schema/model versions, generation time |
| `confidence` | Overall score, human-readable label, and principal confidence drivers |
| `evidence` | Ranked model features or rules for explainability |
| `warnings` | Actionable limitations or risk signals |
| `assumptions` | Assumptions made and their confidence penalty |
| `dataGaps` | Missing data, impact, and recommended way to improve it |

The explainability engine relies on these fields. Model teams must emit meaningful feature names, directions, importance scores, source paths, and narrative hints rather than generic statements such as "model selected this crop."

## Module Output Summary

| Module | Primary result fields | Explainability requirement |
| --- | --- | --- |
| Crop Recommendation | Ranked `recommendations` with agronomic, profitability, water, duration, investment basis/range, and risk scores | Explain the strongest positive factor and any binding constraint for top crops |
| Yield Prediction | Yield-per-hectare range, nullable total-yield range, district comparison | Explain baseline, farm adjustment, weather adjustment, and uncertainty |
| Market Intelligence | Market price ranges, arrivals, demand proxy, freshness, sell date | Separate observed price from forecast price and label estimated demand |
| Allocation Engine | Quantity by market/date, costs, net revenue, nearest-market baseline | Explain why each split beats or does not beat the baseline |
| Irrigation Advisory | Action, next date, depth, frequency, risk, weather/water signals | State when advice is regional because farm sensors are absent |
| Fertilizer Advisory | Nutrient doses, confidence, product guidance, timing and method | Separate measured soil values from location estimates and add safety warnings |
| Explainability Engine | Final summary, action plan, module summaries, contradictions, confidence questions | Preserve uncertainty and never hide conflicts among modules |

## Evidence Contract

Each `evidence` item has five compulsory semantics:

- `sourceModule`: module that created the evidence.
- `feature`: stable machine-readable feature or rule name.
- `direction`: `POSITIVE`, `NEGATIVE`, `NEUTRAL`, or `CONSTRAINT`.
- `importance`: local relative importance from `0` to `1`.
- `narrativeHint`: short factual phrase the explainability engine can safely expand.

When possible, include `valueSnapshot` and `sourceFields`. Source paths use canonical contract paths, for example `locationDerived.climate.forecastRainfallMm14d`.

## Partial Results and Errors

Return `partial` when a useful recommendation exists but important data is missing. Include the missing path in `dataGaps`, explain its impact, and reduce confidence.

Return the shared error envelope when no meaningful result can be produced:

```json
{
  "meta": {
    "requestId": "req-example-001",
    "status": "error",
    "schemaVersion": "1.0.0",
    "serviceVersion": "yield-service-0.1.0",
    "generatedAt": "2026-07-17T11:15:00Z"
  },
  "error": {
    "code": "INVALID_CROP_ID",
    "message": "The selected crop is not supported.",
    "retryable": false,
    "category": "VALIDATION"
  }
}
```

Allowed categories are `VALIDATION`, `DATA_UNAVAILABLE`, `MODEL_FAILURE`, `UPSTREAM_FAILURE`, `TIMEOUT`, and `INTERNAL`. Error codes must be stable machine-readable identifiers; messages may be localized at the presentation layer.

## Contract Locations

- Registry: `contracts/schema-registry.json`
- Canonical profile: `contracts/json-schema/canonical-farm-profile.schema.json`
- Shared definitions: `contracts/json-schema/common.schema.json`
- Inputs: `contracts/json-schema/module-inputs/`
- Outputs: `contracts/json-schema/module-outputs/`
- Shared error: `contracts/json-schema/service-error-output.schema.json`
- TypeScript: `contracts/types/`
- Executable examples: `mocks/fixture-manifest.json`
