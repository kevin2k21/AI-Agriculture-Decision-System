# Dataset Catalog and Ingestion Plan

Reviewed on July 18, 2026. This catalog defines the MVP source priority, target contract fields, expected refresh behavior, and known limitations. Source availability and terms must be checked again before production deployment.

## Selection Principles

- Prefer official Indian sources for operational India-specific truth.
- Use global sources for stable historical features and spatial fallback coverage.
- Preserve the original source, observation time, retrieval time, unit, and confidence for every normalized value.
- Never present gridded or district-level estimates as plot measurements.
- Measured farmer data, such as a recent Soil Health Card, overrides a location estimate while retaining both raw records in the data layer.
- A source outage must lower freshness/confidence or trigger a documented fallback; it must not silently reuse stale data.

## MVP Source Matrix

| Priority | Source | Use in MVP | Main contract targets | Expected refresh | Access/operational note |
| --- | --- | --- | --- | --- | --- |
| P0 | IMD APIs and Agromet | Current weather, short forecast, warnings, seasonal context | `locationDerived.climate.current*`, `forecast*`, `seasonalOutlook` | Current/forecast ingestion at least daily; cache per provider rules | Official India operational source; API access may require attribution and IP whitelisting |
| P0 | TNAU crop production and contingency references | Tamil Nadu crop seasons, varieties, agronomic requirements, irrigation and nutrient rules | Crop catalog/configuration used by recommendation, irrigation and fertilizer modules | Versioned reference import with agronomist review | Knowledge source, not a direct training label; preserve page/publication and review date |
| P0 | FAO-56 crop evapotranspiration guidance | ET0/ETc methodology, crop coefficients and stage concepts | Irrigation calculation configuration | Versioned reference import | Use revised/current guidance with Tamil Nadu crop validation |
| P0 | NASA POWER Daily API | Historical temperature, rainfall, humidity/solar-derived features | `historicalSeasonal*`, evapotranspiration features | Backfill once; refresh recent history periodically | Point API is convenient but gridded and not plot-level; cache repeated cells |
| P1 | ERA5-Land | Long historical climate, soil moisture, evapotranspiration, drought features | Climate history and `districtSoilMoistureIndex` derivations | Historical backfill; daily or weekly incremental refresh | Global 0.1 degree reanalysis; use for features/fallback, not field measurement |
| P0 | SoilGrids static layers | Location-based soil estimate | Soil texture, pH, organic carbon, nitrogen, CEC, bulk density, depth-derived features | Versioned static import | 250 m predictions with uncertainty. REST API is currently paused/beta; use published raster/WebDAV alternatives or precomputed extracts |
| P1 | BHOOMI/NBSS&LUP layers | India soil, land capability, terrain enrichment | `soilClass`, terrain and agro-climatic context | Dataset release based | Validate programmatic access and licensing before making it a runtime dependency |
| P0 when supplied | Soil Health Card or lab report | Plot-measured nutrient and pH values | `optionalFarmerProfile.soilHealthCard` and measured overrides | On upload/new test | Farmer-provided; preserve test date and never infer missing report values |
| P0 | DES district crop production/APY | District crop prevalence and yield baselines | `regionalAgriculture.*` | Annual/seasonal release | Area and production support derived yield; harmonize district boundary/name changes |
| P1 | UPAg | Cross-check and newer agricultural statistics where accessible | Regional agriculture enrichment | Release based | Use as an enrichment/cross-check, not an undocumented replacement for DES series |
| P0 | AGMARKNET via data.gov.in | Daily mandi min/max/modal price and market arrivals where available | Nearby markets, current price, arrivals, price history | Daily | Normalize commodity, variety, grade, unit, market and date before modeling |
| P1 | eNAM dashboards | Market cross-check and available supply/demand signals | Market confidence and demand proxy features | Daily when accessible | True demand/capacity is not uniformly public; label derived demand as estimated |
| P0 | CGWB and India-WRIS | Regional groundwater status and water stress | `waterContext.groundwaterStatus`, drought/water stress features | Quarterly/annual for manual network; faster where telemetry exists | Regional monitoring cannot prove an individual borewell's capacity or reliability |
| P1 | Approved reverse geocoder and elevation model | Administrative hierarchy, timezone, elevation, slope | `admin.*`, `terrain.*` | Static/cache with boundary updates | Store provider and boundary vintage; coordinates remain the canonical location key |
| P0 | Farmer input | Plot area, preferences, water operations, budget, resources, logistics, history | All `optionalFarmerProfile.*` groups | On farmer edit | Optional, private data; require consent and do not invent defaults |

## Source-to-Field Details

### Weather and Climate

Use IMD for current Indian conditions and forecasts. IMD's public API material includes station observations and forecast products, and may require public-IP whitelisting. Use NASA POWER and ERA5-Land for reproducible historical model features. NASA POWER daily data is available from 1981 to near real time, while ERA5-Land provides hourly land variables from 1950 at roughly 9 km native resolution.

Normalize at minimum:

- temperature in degrees Celsius
- relative humidity in percent
- rainfall in millimetres over an explicit time window
- reference evapotranspiration in millimetres per day
- observation/forecast issue time and forecast valid window

Do not mix station observations, forecasts, and reanalysis in one feature without recording `sourceType` and the time basis.

Official references: [IMD APIs](https://mausam.imd.gov.in/responsive/apis.php), [NASA POWER API](https://power.larc.nasa.gov/docs/services/api/), [NASA POWER Daily API](https://power.larc.nasa.gov/docs/services/api/temporal/daily/), [ERA5-Land](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land)

### Soil

The location-only path uses SoilGrids and available Indian soil/land layers as estimates. SoilGrids provides fourteen properties at 250 m resolution and six depth intervals, with prediction uncertainty. Its REST API is currently paused and described as beta, so the MVP should pre-download relevant raster tiles or prepare Tamil Nadu extracts rather than depend on runtime REST availability.

A recent Soil Health Card or laboratory report is higher-confidence plot evidence. Store it under the optional profile, then create the normalized location-derived working value with `sourceType: "SOIL_HEALTH_CARD"` and `derivedFrom` pointing to the farmer field.

Important limitation: SoilGrids total nitrogen is not automatically equivalent to agronomic available nitrogen in `kg/ha`. Any pedotransfer/conversion must be versioned, documented, and confidence-penalized. Phosphorus and potassium estimates should remain unavailable unless a defensible source or measured report exists.

Official references: [SoilGrids](https://isric.org/explore/soilgrids/), [Soil Health Card](https://soilhealth.dac.gov.in/), [BHOOMI Geoportal](https://bhoomigeoportal-nbsslup.in/)

### Crop and Yield Statistics

DES district-wise crop statistics provide crop, season, year, area in hectares, and production in tonnes. Derive district yield as production divided by area only after unit and missing-value checks. Keep year, season, district, crop, and source release in the feature record.

District boundaries and names change over time. Maintain lookup tables for state/district codes and boundary vintage instead of joining only on display names.

Official references: [District crop production statistics](https://www.data.gov.in/catalog/district-wise-season-wise-crop-production-statistics-0), [DES APY reports](https://data.desagri.gov.in/website/crops-apy-report-web), [UPAg](https://upag.gov.in/)

### Market Data

AGMARKNET is the MVP price source. Its public data includes daily wholesale minimum, maximum, and modal prices. Preserve commodity, variety, grade, market, district, state, arrival date, source unit, and ingestion time.

Before training or forecasting:

- convert all prices to INR/kg while retaining raw units
- map market names to stable `marketId` values
- map crop/commodity aliases to stable `cropId` values
- deduplicate corrected or repeated reports
- compute `freshnessHours` from the latest valid observation
- keep estimated demand nullable and label any arrivals-based proxy as estimated

Official references: [AGMARKNET daily mandi prices](https://www.data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi), [eNAM Agmarknet dashboard](https://enam.gov.in/web/dashboard/agmarknet), [eNAM demand and supply](https://enam.gov.in/web/advance-demand-supply)

### Water

CGWB monitors groundwater regionally through a national network and publishes data through reports and India-WRIS; manual observations commonly occur four times per year, with higher-frequency telemetry at some stations. These sources can support regional status and stress signals but cannot reveal a farmer's borewell flow, pumping hours, or actual irrigation reliability.

Therefore, keep regional water fields compulsory but nullable, and keep operational water details optional farmer inputs. Irrigation outputs must be `partial` when regional estimates are used without plot sensors or water-resource details.

Official references: [CGWB groundwater monitoring](https://www.cgwb.gov.in/ground-water-level-monitoring), [India-WRIS](https://indiawris.gov.in/), [data.gov.in soil moisture catalog](https://www.data.gov.in/catalog/daily-data-soil-moisture)

## India Data Gaps and Contract Response

| Gap | Why it matters | MVP response |
| --- | --- | --- |
| Plot nutrient truth from latitude/longitude | Fertilizer dose can be unsafe or inaccurate | Use estimates only for low-confidence screening; request Soil Health Card for actionable dosing |
| Nationwide farm-level yield history | District averages miss farm management differences | Return yield ranges and accept optional farmer history |
| True mandi demand/capacity | Arrivals are not the same as buyer demand | Keep demand nullable or explicitly estimated; penalize allocation confidence |
| Consistent fees, transport, storage and spoilage | Gross price does not equal farmer net value | Collect optional farmer logistics and show a nearest-market baseline |
| Plot water availability and irrigation efficiency | Regional groundwater does not describe a pump or field | Ask for source, reliability, method, flow and hours; provide regional partial advice otherwise |
| Fertilizer and irrigation history | Growth response depends on prior operations | Keep practice history optional and surface the gap in advisories |

India remains the recommended MVP geography because it matches the product goal and has enough public data for location-based crop screening, district-level yield ranges, mandi comparison, and cautious growth advisories. If public-data completeness were the only criterion, the United States would be easier due to USDA NASS/CDL, SSURGO, NOAA, and USDA Market News, but switching geography would not solve the India product problem.

## Ingestion Quality Checklist

Every source adapter must record:

- provider and dataset name
- raw source identifier or URL
- source record version/release where available
- observation time and retrieval time
- original unit and normalized unit
- spatial resolution and matched administrative boundary
- transformation version
- missing/stale/fallback status
- confidence score and reason

Raw provider records should be retained separately from the canonical profile so normalization can be reproduced when mappings change.
