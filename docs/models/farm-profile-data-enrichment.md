# Farm Profile and Data Enrichment Service Specification

## Status and Ownership

- Component ID: P1
- Type: shared backend/data platform; not an ML model
- Suggested owners: backend integration engineer + data engineer
- Contract: `contracts/json-schema/canonical-farm-profile.schema.json`
- Fixtures: `mocks/farm-profiles/location-only.json`, `mocks/farm-profiles/smart-profile.json`

## Product Question

Given latitude, longitude, current date, and optional farmer answers, what is the most complete, traceable, and internally consistent farm profile that every downstream module can safely consume?

## Goals

- Convert one map location into administrative, terrain, soil, climate, crop, market, and regional water context.
- Derive current agricultural season and sowing/harvest windows for the location.
- Merge farmer measurements without deleting lower-priority estimates.
- Normalize units, crop names, market names, dates, and missing values.
- Attach provenance, freshness, source status, and confidence to every enriched field.
- Compute module-specific completeness scores.

## Non-Goals

- Predicting the best crop, yield, price, fertilizer dose, or irrigation schedule.
- Treating district/gridded values as plot measurements.
- Performing automated farm-boundary detection in the MVP.
- Hiding unavailable upstream data with invented defaults.

## Inputs

### Compulsory request data

- `latitude`: decimal degrees, WGS84, -90 to 90.
- `longitude`: decimal degrees, WGS84, -180 to 180.
- `observationDate`: current local date used for season derivation.

### Optional farmer data

- Farm area and tenure.
- Crop preferences and exclusions.
- Soil Health Card values and test date.
- Water source, reliability, method, flow, pump, and operating hours.
- Budget, target income, credit.
- Labour, machinery, logistics, storage.
- Previous crop/yield/problems and fertilizer/irrigation history.

## Source and Extraction Plan

| Source | Raw data to extract | Canonical destination | Processing |
| --- | --- | --- | --- |
| Approved reverse geocoder/boundary layer | State, district, sub-district, village, postal code, timezone | `locationDerived.admin.*` | Point-in-polygon first; geocoder display names second |
| TNAU agro-climatic/cropping references | Zone, crop calendars, season/variety references | `admin.agroClimaticZone`, `seasonContext` | Versioned lookup keyed by district/zone |
| Elevation/terrain layers and BHOOMI enrichment | Elevation, slope, aspect, terrain/land class | `locationDerived.terrain.*` | Raster sample at point; retain spatial resolution |
| SoilGrids static raster extracts | pH, organic carbon, total nitrogen, CEC, bulk density, sand/silt/clay, depth intervals, uncertainty | `locationDerived.soilEstimate.*` | Depth aggregation and texture classification; never infer available P/K |
| Soil Health Card/lab upload | Test date, pH, EC, OC, N, P, K and optional micronutrients | `optionalFarmerProfile.soilHealthCard.*` and measured working overrides | Validate unit/test date; measured value takes precedence |
| IMD | Station observation, humidity, temperature, rainfall, forecast, warnings | `locationDerived.climate.current*`, `forecast*`, `seasonalOutlook` | Select nearest valid station/grid; record issue/valid time |
| NASA POWER/ERA5-Land | Daily/hourly temperature, rainfall, humidity, radiation, wind, soil moisture, ET variables | Historical climate and water-derived features | Aggregate by crop season and year; cache spatial cells |
| DES APY/UPAg | State, district, crop, season, year, area, production | `regionalAgriculture.*` | Harmonize crop/district IDs; derive yield only after unit checks |
| AGMARKNET/eNAM | Market, commodity, variety, grade, date, min/max/modal price, arrivals | `marketContext.nearbyMarkets` and market feature store | Normalize crop/market IDs and INR/kg; calculate freshness |
| CGWB/India-WRIS | Station/block, observation date, groundwater level/status, drought/water context | `waterContext.*` | Spatial nearest/block join; mark regional granularity |
| Internal catalogs | Supported crops, markets, crop aliases and service coverage | `supportedCatalog` | Release-controlled configuration |

## Source Precedence

Use this order for the normalized working value:

1. Recent validated lab or Soil Health Card measurement.
2. Farmer-reported operational fact.
3. Sensor observation with valid quality status.
4. Official operational observation/API.
5. Calculated value from known inputs.
6. Regional statistic.
7. Spatial/model estimate.
8. Unknown.

Lower-priority values remain in raw storage for audit and comparison. The canonical profile contains the selected working value plus `derivedFrom` references.

## Core Processing Requirements

- Assign stable internal `cropId`, `marketId`, district code, and source IDs.
- Normalize prices to INR/kg and land to hectares while retaining raw units.
- Use ISO dates and timezone-aware timestamps.
- Distinguish observation time, forecast issue time, forecast valid time, and retrieval time.
- Set `sourceStatus` to `AVAILABLE`, `ESTIMATED`, `FALLBACK_USED`, `UNAVAILABLE`, or `PENDING_REFRESH`.
- Set unavailable compulsory values to `value: null`; never omit their paths.
- Do not turn unanswered farmer fields into zero, false, or empty arrays.
- Recompute completeness after every enrichment or farmer update.

## Completeness Scoring

Compute a 0-1 score for each downstream module using weighted field availability, source quality, freshness, and spatial granularity. A measured field may receive more weight than a gridded estimate. Scores are advisory and must not be interpreted as model confidence.

Minimum scoring behavior:

- Crop recommendation can remain usable with location, season, climate, estimated soil, and catalog.
- Yield confidence improves strongly with area and farm yield history.
- Allocation requires logistics and storage for more than a low/moderate score.
- Irrigation requires water-source operations or sensor data for high completeness.
- Fertilizer requires a current Soil Health Card/lab test for high completeness.

## API and Error Behavior

- Input validation failure: shared error category `VALIDATION`.
- A single source outage: return a valid profile using fallback/null fields and source statuses.
- Location outside supported geography: `DATA_UNAVAILABLE` or profile with an empty supported catalog, according to endpoint policy.
- Adapter timeout: do not block indefinitely; use cache/fallback and mark freshness.
- Every request and adapter call must share a correlation ID.

## Acceptance Criteria

- Both canonical profile fixtures validate.
- The same coordinate produces stable administrative IDs for the same boundary version.
- All compulsory sections are present even during upstream outages.
- Measured soil values override estimates without deleting estimated records.
- Unit conversions have fixture tests and round-trip metadata.
- No unsupported crop appears in `supportedCatalog`.
- Profile generation completes within 5 seconds from warm cache and within 15 seconds with live adapters for the hackathon deployment.
- Each populated `FieldValue` includes source type, status, confidence, and retrieval time.

## Delivery Plan

### Phase 1 - Hackathon

- Tamil Nadu boundary/config lookup.
- Versioned static soil/terrain extracts for selected districts.
- Cached weather, APY, and mandi example adapters.
- Location-only and Smart Profile endpoints.
- Completeness and precedence logic.

### Phase 2 - Pilot

- Production source connectors, retry/cache policy, raw data lake, district versioning.
- Soil Health Card parsing with review UI.
- Scheduled freshness monitoring and source-quality dashboards.

## Team Deliverables

- Adapter interface and one adapter per P0 source.
- Raw-to-canonical mapping tests.
- Unit/crop/market/district mapping tables.
- Provenance and completeness library.
- Profile API with schema validation.
- Data snapshot manifest containing source, retrieval date, terms, checksum, and transformation version.

## References

- [Dataset catalog](../datasets/DATASET-CATALOG.md)
- [TNAU crop production and varieties](https://agritech.tnau.ac.in/agriculture/crop_production_varieties.html)
- [IMD APIs](https://mausam.imd.gov.in/responsive/apis.php)
- [NASA POWER Daily API](https://power.larc.nasa.gov/docs/services/api/temporal/daily/)
- [ERA5-Land](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land)
- [SoilGrids](https://isric.org/explore/soilgrids/)
- [DES district crop statistics](https://www.data.gov.in/catalog/district-wise-season-wise-crop-production-statistics-0)
- [AGMARKNET daily mandi prices](https://www.data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi)
