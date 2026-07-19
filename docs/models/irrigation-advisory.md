# Irrigation Advisory Module PRD

## Status and Ownership

- Module ID: M5 / `IRRIGATION_ADVISORY`
- Suggested owner: agronomy/rules engineer with irrigation-domain reviewer
- Input schema: `contracts/json-schema/module-inputs/irrigation-advisory-input.schema.json`
- Output schema: `contracts/json-schema/module-outputs/irrigation-advisory-output.schema.json`
- Fixtures: `mocks/model-inputs/irrigation-advisory-input.json`, `mocks/model-outputs/irrigation-advisory-output.json`

## Product Question

For the selected crop and stage, should the farmer irrigate, wait, or seek better field information, and what approximate timing/depth is defensible from the available weather, soil, and water data?

## Safety Positioning

The MVP is agronomic decision support, not automated irrigation control. Location-only advice is regional and must return `partial` when plot moisture, crop establishment date, or water-system details are missing.

## Goals

- Combine crop stage, crop coefficient, ET0, effective rainfall, soil water holding capacity, and optional field water data.
- Avoid irrigation immediately before meaningful forecast rainfall.
- Explain water deficit, forecast, and source limitations.
- Provide actionable data requests when exact scheduling is unsafe.

## Non-Goals

- Opening valves/pumps or integrating IoT controllers.
- Claiming precise field moisture from district/gridded data.
- Training a black-box scheduler without measured irrigation outcomes.
- Advice for unsupported crops/stages.

## Inputs

### Required

- Canonical profile, selected crop, and normalized `cropStage`.
- Forecast rainfall, ET0 or weather needed to derive it.
- Estimated soil texture/water holding capacity and regional soil moisture/drought signal.

### Optional but important

- Sowing/transplanting date and stage observation.
- Water source, reliability, flow, pump hours, irrigation method.
- Field/sensor soil moisture and recent rainfall/irrigation history.
- Farm area for volume and duration conversion.

The current schema supports crop stage but not explicit sowing date/sensor series. Add them through versioned contracts before operational dependence.

## Dataset and Reference Plan

| Source | Extract | Use |
| --- | --- | --- |
| IMD | Forecast rainfall, temperature, humidity, wind/solar where available | Operational forecast and ET0 input |
| NASA POWER/ERA5-Land | Historical weather, ET/radiation, soil moisture | Historical norms and fallback; not plot truth |
| FAO-56 revised guidance | ET0 method, crop coefficients, stage lengths, effective rainfall/water-balance concepts | Core calculation methodology |
| TNAU crop irrigation guidance | Tamil Nadu crop/stage schedules, critical stages, local practices | Crop configuration and local validation |
| SoilGrids/BHOOMI | Texture, depth, available-water proxies, drainage | Location-based soil-water estimate |
| CGWB/India-WRIS | Groundwater/drought regional status | Constraint/risk signal only |
| Farmer/sensors | Method, reliability, flow, recent irrigation, measured moisture | High-confidence farm adjustment |

## Recommended Engine

### MVP: deterministic water balance

```text
ETc = Kc(crop, stage) * ET0
netDeficit = previousDeficit + ETc - effectiveRainfall - recentIrrigation
readilyAvailableWater = rootDepth * availableWaterCapacity * depletionFraction
```

Recommend irrigation when the modeled deficit approaches the crop/stage threshold, unless forecast effective rainfall is expected to close it. Convert net depth to gross depth using irrigation efficiency only when method is known.

Use the revised FAO-56 reference plus reviewed TNAU crop/stage configuration. Version all coefficients and thresholds.

### Future ML

Only after collecting sensor moisture, irrigation events, crop stage, weather, and agronomist outcome labels, consider a residual model that corrects water-balance bias. Keep the physical water balance as baseline and guardrail. Do not train ML in the hackathon.

## Rule and Data Behavior

- If ET0 is unavailable, use an approved fallback with lower confidence; never silently substitute an unrelated variable.
- Effective rainfall must be less than or equal to forecast/observed rainfall and use a documented method.
- Gridded soil moisture is a regional signal, not volumetric field moisture.
- Flood/drip/sprinkler efficiencies differ; unknown method prevents precise gross water recommendation.
- Salinity, waterlogging/flood risk, and critical crop stages can override generic scheduling.
- Rain forecast uncertainty should produce hold/recheck advice rather than false precision.

## Evaluation

Without field outcomes, validate against agronomist-reviewed scenarios and published worked examples.

| Metric | MVP target |
| --- | --- |
| Water-balance arithmetic tests | 100% |
| Unsafe contradiction rate | 0% on curated cases |
| Agronomist action agreement (`IRRIGATE/HOLD/RECHECK`) | >= 90% on supported scenarios |
| Forecast-rain avoidance cases | 100% expected behavior |
| Location-only partial-status compliance | 100% when required farm data is absent |
| Schema validity | 100% |

Later pilot metrics: soil-moisture MAE, irrigation-event precision/recall, water used per hectare, and yield/non-stress outcomes.

## Output Requirements

- Action, next date, approximate depth/frequency when defensible, and risk.
- Signals: rainfall forecast, ET0, soil-moisture index, farmer water reliability.
- Shared confidence/evidence/warnings/assumptions/data gaps.

Evidence must identify crop coefficient/stage, ET0, rainfall, soil-water estimate, irrigation method/efficiency, and any overriding risk.

## Confidence and Error Policy

- High confidence requires known stage/date, fresh forecast, crop coefficients, usable soil-water estimate, irrigation method/reliability, and preferably field moisture/recent irrigation.
- Location-only advice is low/moderate and regional.
- Unsupported crop/stage returns `VALIDATION`.
- Missing operational data returns `partial` with questions, unless no meaningful action can be produced.

## Acceptance Criteria

- No negative depth/frequency and no fabricated precision.
- Advice changes deterministically with rainfall, stage, and measured moisture scenarios.
- Forecast issue/valid times are respected.
- Every coefficient is traceable to a versioned crop configuration.
- Water source unreliability and flood/waterlogging risks appear in warnings.
- Service output and error fixtures validate.

## Monitoring

- Forecast/source freshness, fallback use, and missing stage/water details.
- Distribution of irrigate/hold/recheck actions and recommended depths.
- Rule/config versions and out-of-range inputs.
- Farmer feedback/actual events only with consent.

## Delivery Plan and Team Deliverables

### Hackathon

- Crop/stage coefficient table for supported crops.
- FAO-style daily balance calculator and forecast-rain rule.
- Agronomist scenario suite and contract-valid API.

### Pilot

- Sensor/recent irrigation input, field calibration, volume/pump-time conversion, residual ML evaluation.

Deliver the coefficient source table, calculation library, scenario tests, safety review record, service endpoint, and limitation/model card.

## References

- [FAO crop evapotranspiration guidelines](https://www.fao.org/4/X0490E/x0490e00.htm)
- [TNAU crop production portal](https://agritech.tnau.ac.in/agriculture/CropProduction/crop_production_varieties.html)
- [CGWB groundwater monitoring](https://www.cgwb.gov.in/ground-water-level-monitoring)
- [Dataset catalog](../datasets/DATASET-CATALOG.md)
