# Fertilizer Advisory Module PRD

## Status and Ownership

- Module ID: M6 / `FERTILIZER_ADVISORY`
- Suggested owner: agronomy/rules engineer; mandatory soil-science/agronomist reviewer
- Input schema: `contracts/json-schema/module-inputs/fertilizer-advisory-input.schema.json`
- Output schema: `contracts/json-schema/module-outputs/fertilizer-advisory-output.schema.json`
- Fixtures: `mocks/model-inputs/fertilizer-advisory-input.json`, `mocks/model-outputs/fertilizer-advisory-output.json`

## Product Question

For the selected crop, stage, target yield, and available soil evidence, what nutrient guidance can be given safely, and what information is still required before product-level dosing?

## Safety Positioning

This module must begin as a reviewed soil-test/crop-rule engine, not an ML dose generator. Location estimates may support educational screening but must not produce high-confidence plot prescriptions. Final guidance should advise confirmation with local extension/agronomy support where appropriate.

## Goals

- Separate nutrient requirement (`kg nutrient/ha`) from commercial product quantity.
- Give Soil Health Card/lab values priority over location estimates.
- Account for crop, stage, target yield, soil status, previous crop, and application history.
- Surface missing pH/EC/N/P/K and avoid false precision.
- Provide timing/method guidance and warnings.

## Non-Goals

- Replacing soil testing or local regulatory/extension guidance.
- Diagnosing deficiency from images.
- Recommending pesticides/herbicides.
- ML training without agronomist-approved plot-level labels and outcomes.

## Inputs

### Required

- Canonical profile, selected crop, crop stage.
- Location-estimated soil context with provenance.

### Optional but required for high confidence

- Soil Health Card/lab test date, pH, EC, OC, N, P, K and relevant micronutrients.
- Target yield in kg/ha.
- Previous crop, residue/organic input, fertilizer history.
- Irrigation method/water condition and crop-stage observation.

SoilGrids total nitrogen is not equivalent to agronomic available N in kg/ha. Location estimates must not be converted into prescription values without a versioned, validated method.

## Dataset and Knowledge Plan

| Source | Extract | Use |
| --- | --- | --- |
| Soil Health Card/lab report | Test date, pH, EC, OC, N, P, K, S and micronutrients when supplied | Plot evidence and soil-status class |
| TNAU crop nutrient management | Crop/variety, basal/top-dress nutrients, stage/timing, local product/practice guidance | Primary Tamil Nadu rule table |
| ICAR/STCR/extension references | Soil-test/target-yield equations and balanced nutrient principles | Cross-check and later calibrated rules |
| SoilGrids/BHOOMI | pH, OC, texture/CEC and uncertainty | Location-only context; no unsupported P/K dosing |
| Farmer history | Previous crop, applied products/doses/dates, organic inputs | Carryover and duplicate-application protection |
| Internal fertilizer catalog | Product name, N-P2O5-K2O percentages, local availability | Nutrient-to-product conversion after nutrient plan |

All recommendation tables require source, geography, crop/variety, soil/test method, publication/review date, units, and agronomist approval.

## Recommended Engine

### MVP rule pipeline

1. Validate crop/stage and soil evidence.
2. Select reviewed TNAU/approved recommendation for crop and production system.
3. Classify measured soil nutrients using the report's valid interpretation method.
4. Adjust base nutrient requirement using reviewed soil-test or target-yield rules.
5. Subtract only documented recent applications/carryover.
6. Convert nutrient requirement to product quantity using guaranteed analysis.
7. Validate timing, split application, pH/EC/waterlogging and maximum-dose guardrails.
8. Emit rationale, source, assumptions, and request for missing test data.

Product conversion must account for nutrients supplied by all selected products; avoid double-counting N from DAP or compound fertilizers.

### Future ML

Consider a supervised response model only with consented plot data containing soil test method, cultivar, nutrient doses/timing, weather/irrigation, management, and yield/quality outcomes. The model should estimate yield response or residual correction, not directly output an unconstrained product dose. Keep agronomic guardrails mandatory.

## Evaluation and Safety Gates

| Check | MVP target |
| --- | --- |
| Nutrient-to-product arithmetic | 100% curated/unit tests |
| Maximum/minimum guardrail violations | 0 |
| Duplicate nutrient accounting | 0 |
| Agronomist agreement on supported scenarios | 100% before hackathon release |
| Location-only high-confidence dose | 0 occurrences |
| Missing/stale soil-test warning | 100% |
| Schema validity | 100% |

Do not optimize only for predicted yield. Balanced nutrient use, soil health, water condition, crop safety, and uncertainty are release criteria.

## Output Requirements

- `nutrientPlan[]`: nutrient ID/name, recommended dose or null, confidence, rationale.
- `productGuidance[]`: product, dose or null, timing window, method.
- Shared confidence/evidence/warnings/assumptions/data gaps.

Evidence must distinguish measured soil values, farmer-reported history, regional estimates, and rule-table sources. If no defensible dose exists, return null dose with a clear test/action request rather than zero.

## Confidence and Error Policy

- High confidence requires a recent, valid, plot-relevant soil test and a reviewed crop/stage rule.
- Estimated pH/texture may support low-confidence educational advice; estimated N/P/K cannot masquerade as measured data.
- Unsupported crop/stage is `VALIDATION`.
- Missing soil test generally returns `partial`; invalid/conflicting units return validation error until corrected.

## Acceptance Criteria

- Every non-null dose has a traceable rule/source and unit.
- Product nutrient totals reconcile with the nutrient plan within tolerance.
- Soil test date/source and confidence affect output confidence.
- The module never generates negative doses.
- Warnings cover stale tests, salinity/extreme pH, missing micronutrients where relevant, and regional-only estimates.
- All supported-crop scenarios are signed off by an agronomist.
- Output and error fixtures validate.

## Monitoring

- Soil-test availability, age, unit errors and source type.
- Null/partial recommendation rate.
- Recommended nutrient/product distributions and guardrail triggers.
- Rule/catalog version usage.
- Farmer outcomes/adverse reports require immediate review and are collected only with consent.

## Delivery Plan and Team Deliverables

### Hackathon

- One reviewed recommendation table per supported crop/stage.
- Soil-test precedence and nutrient-product calculator.
- Location-only partial guidance and Smart Profile tested path.
- Safety scenario suite and contract-valid API.

### Pilot

- Broader micronutrients, target-yield/STCR calibration, localized product catalog, agronomist workflow, response-data collection.

Deliver source-backed rule tables, product composition catalog, calculation/guardrail library, agronomist sign-off record, tests, API, and safety/model card.

## References

- [Soil Health Card nutrient coverage](https://soilhealth.dac.gov.in/files/FAQ_Final_English.pdf)
- [TNAU crop production portal](https://agritech.tnau.ac.in/agriculture/CropProduction/crop_production_varieties.html)
- [ICAR balanced fertilizer guidance](https://www.icar.gov.in/en/balanced-fertilizer-use-essential-sustainable-soil-health-and-crop-productivity-organised-icar)
- [Dataset catalog](../datasets/DATASET-CATALOG.md)
