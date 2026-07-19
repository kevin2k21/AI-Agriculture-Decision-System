# Required vs Optional Matrix

## Rule

- Compulsory means the section must exist in the canonical farm profile.
- Optional means the section depends on farmer input, uploaded documents, or field operations.
- Compulsory fields may still contain `null` values when the external source is unavailable. In that case the profile must preserve `sourceStatus`, `confidence`, and provenance.

## Compulsory Sections

| Section | Why compulsory | Typical source |
| --- | --- | --- |
| `location.latitude`, `location.longitude` | The entire system begins from farm location | GPS or map pin |
| `seasonContext` | Every downstream model is season-sensitive | Derived from date and location |
| `supportedCatalog` | Prevents recommending unsupported crops or markets | Internal config |
| `locationDerived.admin` | Needed for district and state-level lookups | Reverse geocoding |
| `locationDerived.terrain` | Useful for drainage, flood, and slope reasoning | BHOOMI, terrain datasets |
| `locationDerived.soilEstimate` | Gives the lowest acceptable agronomy baseline | BHOOMI, SoilGrids |
| `locationDerived.climate` | Needed for crop, yield, irrigation, and fertilizer logic | IMD, NASA POWER, ERA5-Land |
| `locationDerived.regionalAgriculture` | Supports crop and yield baselines | DES, UPAg |
| `locationDerived.marketContext` | Needed for market comparison and explainability | AGMARKNET, eNAM |
| `locationDerived.waterContext` | Needed for irrigation-aware recommendations | India-WRIS, CGWB, soil moisture |
| `completeness` | Needed to express confidence honestly | Backend orchestration |

## Optional Sections

| Section | Why optional | Typical source |
| --- | --- | --- |
| `optionalFarmerProfile.farmDetails` | Requires farmer input | Farmer |
| `optionalFarmerProfile.cropPreferences` | Requires farmer choice and constraints | Farmer |
| `optionalFarmerProfile.soilHealthCard` | Only available when a test exists | Soil Health Card or lab |
| `optionalFarmerProfile.waterResources` | Operational farm details are not derivable from location alone | Farmer |
| `optionalFarmerProfile.finance` | Private farm economics | Farmer |
| `optionalFarmerProfile.resources` | Private labor and machinery context | Farmer |
| `optionalFarmerProfile.logistics` | Required for strong allocation decisions, but not derivable automatically | Farmer |
| `optionalFarmerProfile.farmHistory` | Historical yield and crop problems are private or unavailable | Farmer |
| `optionalFarmerProfile.farmPractices` | Fertilizer and irrigation histories are practice data | Farmer |

## Module Impact

| Module | Works with only compulsory data | Improves strongly with optional data |
| --- | --- | --- |
| Crop Recommendation | Yes | Yes |
| Yield Prediction | Yes, as regional baseline plus adjustment | Yes |
| Market Intelligence | Yes | Yes |
| Allocation Engine | Partially | Yes, especially logistics and storage |
| Irrigation Advisory | Partially | Yes, especially water source and method |
| Fertilizer Advisory | Partially | Yes, especially Soil Health Card |
| Explainability Engine | Yes | Yes |
