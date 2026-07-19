# AI-ADSS Module Catalog

## Module Count

AI-ADSS has **7 contracted decision modules** and **1 shared platform service**.

| ID | Component | Type | MVP implementation |
| --- | --- | --- | --- |
| M1 | Crop Recommendation | Predictive + rules | Gradient-boosted suitability model, agronomic rules, constraint filter, ranker |
| M2 | Yield Prediction | Predictive | Crop-specific gradient-boosted regression with quantile/conformal intervals |
| M3 | Market Intelligence | Predictive time series | Seasonal baseline plus lag-feature gradient boosting and quantile forecasts |
| M4 | Allocation Engine | Decision optimization | Deterministic rules plus LP/MILP optimization; no trained model |
| M5 | Irrigation Advisory | Agronomy decision support | FAO-56-style water balance and safety rules; no trained model in MVP |
| M6 | Fertilizer Advisory | Agronomy decision support | Soil-test/crop recommendation rules with agronomist approval; no trained model in MVP |
| M7 | Explainability Engine | Decision aggregation | Deterministic evidence composer; optional constrained language rendering |
| P1 | Farm Profile and Data Enrichment | Shared data platform | API adapters, spatial joins, normalization, provenance, completeness scoring |

The original PDF grouped Crop, Yield, Market, Allocation, Explainability, and Farm Profile/Data Enrichment as the initial functional architecture. The current repository adds Irrigation and Fertilizer as independent contracted modules, while treating Farm Profile/Data Enrichment as shared infrastructure rather than an ML model. Therefore, team planning should use seven module teams plus one backend/data-enrichment workstream.

## Recommended MVP Scope

- Geography: Tamil Nadu first, limited to 1-3 districts.
- Crops: 3-5 crops that exist in crop, yield, market, cost, irrigation, and fertilizer references.
- Markets: 5-10 supported mandis or buying centres.
- Forecast horizon: 7-14 days for operational weather and market outputs.
- Internal units: hectares, kilograms, millimetres, INR, INR/kg, kg/ha.
- Training policy: never train/test on random rows when the same district, market, or future period can leak across the split.
- Release policy: a crop cannot enter the supported catalog until every downstream module can process it or explicitly return a documented partial response.

## Dependency Order

```text
Farm Profile/Data Enrichment
        |
        +--> Crop Recommendation
        |
        +--> Yield Prediction
        |
        +--> Market Intelligence
        |
        +--> Irrigation Advisory
        |
        +--> Fertilizer Advisory
        |
        +--> Allocation Engine <-- Yield + Market
        |
        +--> Explainability Engine <-- all available module outputs
```

## Shared Definition of Done

Every module is integration-ready only when:

1. Its input fixture validates against the registered input schema.
2. Its success/partial fixture validates against the registered output schema.
3. Its failure path validates against the shared service-error schema.
4. A deterministic baseline exists before the recommended model or solver is added.
5. Evaluation uses geography/time-aware holdouts and records the exact dataset snapshot.
6. Every output includes confidence, evidence, warnings, assumptions, and data gaps.
7. Location-only and Smart Profile integration tests both pass.
8. The service can run locally from a documented command and returns the same `requestId`.
9. Model/data versions are logged for every prediction.
10. Known limitations are visible to the explainability engine and farmer-facing UI.

## PRD Index

- [Farm Profile and Data Enrichment](farm-profile-data-enrichment.md)
- [Crop Recommendation](crop-recommendation.md)
- [Yield Prediction](yield-prediction.md)
- [Market Intelligence](market-intelligence.md)
- [Allocation Engine](allocation-engine.md)
- [Irrigation Advisory](irrigation-advisory.md)
- [Fertilizer Advisory](fertilizer-advisory.md)
- [Explainability Engine](explainability-engine.md)
