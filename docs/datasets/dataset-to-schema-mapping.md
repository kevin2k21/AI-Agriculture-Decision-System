# Dataset to Schema Mapping

This document maps real-world data sources to the canonical farm profile and module contracts.

Reviewed on July 17, 2026.

## Recommended India-First Stack

| Schema group | Recommended primary sources | Why it is included | Contract treatment |
| --- | --- | --- | --- |
| Admin location, agro-climatic context | IMD, BHOOMI, standard reverse geocoding | Strong location-derived context from latitude and longitude | Compulsory section, nullable values allowed |
| Current weather and short forecast | IMD APIs | Best official India weather source for current and short-range operational use | Compulsory section |
| Historical climate features | NASA POWER, ERA5-Land | Easier historical model features than relying only on official Indian archives | Compulsory section |
| Soil estimate from location | BHOOMI, SoilGrids | Best lat/lon-based soil fallback when no farmer soil test is available | Compulsory section |
| Soil test measurements | Soil Health Card, lab upload | Highest-confidence nutrient and pH information | Optional farmer section |
| District crop baselines and yield baselines | DES crop statistics, DES APY reports, UPAg | Strong crop-season-district reference layer | Compulsory section |
| Market prices and arrivals | AGMARKNET, eNAM dashboards | Best public India-first market stack for MVP | Compulsory section |
| Water context | India-WRIS, CGWB, district soil moisture datasets | Useful region-level irrigation signals, but not farm-level truth | Compulsory section |
| Farm area, budget, logistics, storage, machinery | Farmer input | Needed for optimization and more accurate ranking | Optional farmer section |
| Fertilizer history, irrigation operations, previous yield | Farmer input | Needed for high-confidence advisory modules | Optional farmer section |

## Source Links

- [IMD API Management](https://api.imd.gov.in/)
- [IMD APIs and weather data services](https://mausam.imd.gov.in/responsive/apis.php)
- [IMD Agricultural Meteorology Division](https://imdagrimet.gov.in/)
- [NASA POWER](https://power.larc.nasa.gov/)
- [ERA5-Land](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-land)
- [BHOOMI Geoportal](https://bhoomigeoportal-nbsslup.in/)
- [Soil Health Card portal](https://soilhealth.dac.gov.in/)
- [SoilGrids](https://www.isric.org/explore/soilgrids)
- [District-wise season-wise crop production statistics](https://www.data.gov.in/catalog/district-wise-season-wise-crop-production-statistics-0)
- [DES APY reports](https://data.desagri.gov.in/website/crops-apy-report-web)
- [Unified Portal for Agricultural Statistics](https://upag.gov.in/)
- [AGMARKNET daily mandi prices](https://www.data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi)
- [eNAM Agmarknet dashboard](https://enam.gov.in/web/dashboard/agmarknet)
- [eNAM advance demand and supply page](https://enam.gov.in/web/advance-demand-supply)
- [India-WRIS](https://www.cwc.gov.in/en/water-resources-information-system-wris)
- [CGWB groundwater level monitoring](https://cgwb.gov.in/en/ground-water-level-monitoring)
- [Daily data of soil moisture](https://www.data.gov.in/catalog/daily-data-soil-moisture)

## India Public Data Gaps

These gaps are why the contract keeps some sections compulsory-but-nullable and many business constraints optional.

| Needed field for full vision | India public coverage | Contract decision |
| --- | --- | --- |
| Plot-specific soil nutrients from latitude and longitude alone | Weak or estimated only without Soil Health Card or lab data | Keep location soil estimate compulsory, keep real soil test optional |
| Farm-level historical yield | Usually not publicly available nationwide at farm level | Keep district baselines compulsory, farmer yield history optional |
| True market demand and market capacity | Public arrivals and prices are stronger than public demand and capacity | Keep demand nullable and confidence-sensitive |
| Market fees, commissions, transport economics, spoilage | Not consistently available as public nationwide machine-readable data | Keep optimization cost fields optional |
| Farm-level irrigation capacity and reliability | Regional signals exist, farm-level operational truth does not | Keep water context compulsory, water operations optional |
| Fertilizer application history and stage-specific practice | Usually farmer-reported or partner-collected | Keep fertilizer history optional |

## Best Fallback Country for a Data-Richer MVP

If the goal were purely public-data ease rather than India relevance, the United States would be the best MVP geography.

- [USDA NASS](https://www.nass.usda.gov/Data_and_Statistics/)
- [Cropland Data Layer](https://www.nass.usda.gov/Research_and_Science/Cropland/SARS1a.php)
- [SSURGO soils](https://www.nrcs.usda.gov/resources/data-and-reports/soil-survey-geographic-database-ssurgo)
- [NOAA Climate Data Online](https://www.ncei.noaa.gov/cdo-web/)
- [USDA Market News](https://www.ams.usda.gov/market-news)
- [My Market News](https://mymarketnews.ams.usda.gov/)
- [USDA irrigation survey](https://www.nass.usda.gov/Surveys/Guide_to_NASS_Surveys/Farm_and_Ranch_Irrigation/)

The repository still uses an India-first contract strategy because the product goal is India-focused and the MVP can succeed with scoped expectations.
