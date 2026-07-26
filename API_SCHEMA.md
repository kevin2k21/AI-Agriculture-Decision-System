# AI Agricultural Decision Support System (AI-ADSS) - API Request & Response Schemas

This document provides a comprehensive analysis of all API request and response schemas, TypeScript interfaces, JSON Schemas, and data models across the AI Agricultural Decision Support System repository.

---

## 1. Overview & System Architecture

The **AI Agricultural Decision Support System (AI-ADSS)** uses a unified **Canonical Farm Profile** contract model. All advisory microservices ingest a canonical farm profile object along with module-specific parameters and respond with a standardized output envelope containing predictions, recommendations, confidence scores, explainability evidence, warnings, assumptions, and data gap analyses.

### Key Architectural Characteristics
- **Unified Entry Point**: Raw geographic coordinates (`latitude`, `longitude`) and date are enriched by the backend (`/farm-profiles/enrich`) into a rich `CanonicalFarmProfile`.
- **Standardized Response Envelope**: Every service output incorporates common metadata (`meta`), confidence assessment (`confidence`), evidence signals (`evidence`), warning items (`warnings`), assumptions (`assumptions`), and data gap feedback (`dataGaps`).
- **Standardized Error Envelope**: All services utilize a shared error payload structure (`ServiceErrorOutput`) for structured error reporting.
- **Contract Driven Validation**: Schemas are defined in JSON Schema (Draft 2020-12) under `contracts/json-schema/` and TypeScript interfaces under `contracts/types/`.

---

## 2. OpenAPI / Swagger Specifications

> **Status**: **No native OpenAPI / Swagger specification files (such as `openapi.json`, `openapi.yaml`, or `swagger.json`) exist in the repository.**

Instead of an OpenAPI document, contract enforcement, schema validation, and type safety in this repository are maintained through:
1. **JSON Schemas (Draft 2020-12)** located in [contracts/json-schema/](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema)
2. **TypeScript Interfaces & Types** located in [contracts/types/](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/types)
3. **Schema Registry** mapping file at [contracts/schema-registry.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/schema-registry.json)
4. **Contract Validator Utility** at [scripts/lib/contract-validator.mjs](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/scripts/lib/contract-validator.mjs) using Ajv 2020.

---

## 3. Schema Models & Data Types Summary

| Schema Type | Technology / Format | Location in Repository |
| --- | --- | --- |
| **JSON Schemas** | JSON Schema Draft 2020-12 | [contracts/json-schema/](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema) |
| **TypeScript Types** | TypeScript Interfaces & Type Aliases | [contracts/types/](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/types) |
| **Schema Registry** | JSON Mapping File | [contracts/schema-registry.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/schema-registry.json) |
| **Execution Fixtures** | JSON Sample Payloads | [mocks/model-inputs/](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/mocks/model-inputs), [mocks/model-outputs/](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/mocks/model-outputs) |
| **Pydantic / Zod / DTOs** | Not used in current JS/TS implementation | N/A |

---

## 4. Shared Common Data Structures & Envelopes

### 4.1 FieldValue Wrapper (`FieldValue<T>`)
Every derived or estimated field in the `CanonicalFarmProfile` wraps its primitive value with metadata describing data provenance and confidence.

```typescript
export interface FieldValue<T = unknown> {
  valueType: "STRING" | "NUMBER" | "BOOLEAN" | "DATE" | "STRING_ARRAY" | "NUMBER_ARRAY" | "OBJECT";
  value: T | null;
  unit?: string | null;
  sourceType: "GPS" | "FARMER" | "SOIL_HEALTH_CARD" | "LAB_TEST" | "SENSOR" | "IMD_API" | "NASA_POWER" | "ERA5_LAND" | "SOILGRIDS" | "BHOOMI" | "DES" | "UPAG" | "AGMARKNET" | "ENAM" | "INDIA_WRIS" | "CGWB" | "MODEL" | "MANUAL_RULE" | "UNKNOWN";
  sourceName?: string | null;
  sourceStatus: "AVAILABLE" | "ESTIMATED" | "FALLBACK_USED" | "UNAVAILABLE" | "PENDING_REFRESH";
  confidence: number | null; // Value between 0.0 and 1.0
  observedAt?: string | null; // ISO Date-Time
  retrievedAt?: string | null; // ISO Date-Time
  derivedFrom?: string[]; // Array of source field JSON paths
  notes?: string | null;
}
```

### 4.2 Standard Shared Output Envelope (`OutputEnvelope`)
All successful response payloads inherit from this base envelope structure:

```typescript
export interface OutputEnvelope {
  meta: ResponseMeta;
  confidence: ConfidenceBlock;
  evidence: EvidenceItem[];
  warnings: WarningItem[];
  assumptions: AssumptionItem[];
  dataGaps: DataGapItem[];
}
```

#### Field Descriptions for `OutputEnvelope` Sub-Objects:
- **`meta`**: Response correlation metadata (`requestId`, `status`: `"success"` | `"partial"`, `schemaVersion`, `modelVersion`, `generatedAt`).
- **`confidence`**: Overall result confidence evaluation (`score`: 0..1, `label`: `"VERY_LOW"` | `"LOW"` | `"MODERATE"` | `"HIGH"` | `"VERY_HIGH"`, `drivers`: array of string explanations).
- **`evidence`**: Machine-readable feature importance array for downstream explainability (`sourceModule`, `feature`, `direction`: `"POSITIVE"` | `"NEGATIVE"` | `"NEUTRAL"` | `"CONSTRAINT"`, `importance`: 0..1, `valueSnapshot`, `narrativeHint`, `sourceFields`).
- **`warnings`**: Operational signals or limitations (`code`, `message`, `severity`: `"INFO"` | `"LOW"` | `"MEDIUM"` | `"HIGH"`, `relatedFields`).
- **`assumptions`**: Fallback assumptions made due to missing inputs (`assumption`, `impact`, `confidencePenalty`).
- **`dataGaps`**: Missing fields and recommendations (`field`, `reason`, `impact`, `recommendedAction`).

### 4.3 Standard Shared Service Error Envelope (`ServiceErrorOutput`)
Returned when an endpoint encounters an unrecoverable validation error, data unavailability, or execution failure.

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
    "category": "VALIDATION",
    "fieldErrors": [
      { "field": "selectedCrop.cropId", "message": "Crop ID must be in supported catalog." }
    ],
    "upstreamService": null
  }
}
```

---

## 5. API Endpoint Specifications

---

### 5.1 Backend Farm Profile Enrichment API

- **Endpoint URL**: `/farm-profiles/enrich`
- **HTTP Method**: `POST`
- **Service Implementation**: [backend/farm-profile-enrichment/server.mjs](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/backend/farm-profile-enrichment/server.mjs)
- **Service Logic**: [backend/farm-profile-enrichment/service.mjs](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/backend/farm-profile-enrichment/service.mjs)
- **Description**: Accepts latitude, longitude, observation date, and optional farmer-supplied responses. Enriches location into administrative boundaries, terrain metrics, spatial soil estimates, weather forecasts, regional crop baselines, and market context.

#### Input Schema (`FarmProfileEnrichmentRequest`)

```json
{
  "latitude": 10.787,
  "longitude": 79.1378,
  "observationDate": "2026-07-17",
  "optionalFarmerProfile": {}
}
```

##### Field Descriptions (Input):
- `latitude` *(number, required)*: Decimal latitude between -90.0 and 90.0.
- `longitude` *(number, required)*: Decimal longitude between -180.0 and 180.0.
- `observationDate` *(string, required)*: ISO calendar date string (`YYYY-MM-DD`).
- `optionalFarmerProfile` *(object, optional)*: Partial farmer inputs (e.g. `farmDetails`, `soilHealthCard`, `waterResources`, `finance`, `cropPreferences`).

#### Output Schema (`CanonicalFarmProfile`) - HTTP 201 Created
Returns the full enriched canonical farm profile JSON object adhering to `contracts/json-schema/canonical-farm-profile.schema.json`.

##### Error Responses:
- **HTTP 400 Bad Request**: Invalid body formatting or parameter range errors (`ServiceErrorOutput`).
- **HTTP 422 Unprocessable Entity**: Coordinates fall outside supported geographic boundaries (`ServiceErrorOutput`).
- **HTTP 500 Internal Server Error**: Internal enrichment engine failure (`ServiceErrorOutput`).

---

### 5.2 Crop Recommendation Service API

- **Endpoint URL**: `/crop-recommendation/recommend` (or `POST /api/v1/crop-recommendation`)
- **HTTP Method**: `POST`
- **JSON Schema (Input)**: [contracts/json-schema/module-inputs/crop-recommendation-input.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-inputs/crop-recommendation-input.schema.json)
- **JSON Schema (Output)**: [contracts/json-schema/module-outputs/crop-recommendation-output.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-outputs/crop-recommendation-output.schema.json)
- **TypeScript Type**: `CropRecommendationInput` $\rightarrow$ `CropRecommendationOutput`
- **Description**: Ranks candidate crops based on agronomic suitability, profitability proxy, water compatibility, investment requirements, and risk level.

#### Input Schema (`CropRecommendationInput`)

```json
{
  "requestId": "req-crop-rec-001",
  "farmProfile": { /* CanonicalFarmProfile */ },
  "candidateCropIds": ["paddy", "maize", "groundnut"]
}
```

##### Field Descriptions (Input):
- `requestId` *(string, required)*: Unique client tracking ID.
- `farmProfile` *(object, required)*: Fully enriched `CanonicalFarmProfile`.
- `candidateCropIds` *(string[], optional)*: Subset of crop IDs to evaluate. If omitted, all catalog crops are evaluated.

#### Output Schema (`CropRecommendationOutput`)

```json
{
  "meta": {
    "requestId": "req-crop-rec-001",
    "status": "success",
    "schemaVersion": "1.0.0",
    "modelVersion": "crop-weighted-baseline-0.1.0",
    "generatedAt": "2026-07-17T10:00:00Z"
  },
  "confidence": {
    "score": 0.85,
    "label": "HIGH",
    "drivers": ["Farm-profile completeness 85%", "Location-estimated soil values"]
  },
  "evidence": [
    {
      "sourceModule": "CROP_RECOMMENDATION",
      "feature": "agronomic_suitability",
      "direction": "POSITIVE",
      "importance": 0.4,
      "valueSnapshot": 0.88,
      "narrativeHint": "Paddy evaluated against season and soil rules.",
      "sourceFields": ["seasonContext.derivedSeason", "locationDerived.soilEstimate.ph"]
    }
  ],
  "warnings": [],
  "assumptions": [],
  "dataGaps": [],
  "recommendations": [
    {
      "cropId": "paddy",
      "cropName": "Paddy (Rice)",
      "rank": 1,
      "totalScore": 0.84,
      "agronomicSuitability": 0.88,
      "profitabilityProxy": 0.76,
      "waterCompatibility": 0.8,
      "estimatedDurationDays": 120,
      "estimatedInvestmentInr": {
        "currency": "INR",
        "lower": 35000,
        "expected": 42000,
        "upper": 50000
      },
      "investmentBasis": "PER_HECTARE",
      "riskLevel": "LOW"
    }
  ]
}
```

##### Field Descriptions (Output):
- `meta` *(object, required)*: Response correlation metadata.
- `confidence` *(object, required)*: Overall recommendation confidence assessment.
- `evidence` *(array, required)*: Supporting features for explainability.
- `warnings` *(array, required)*: Risk signals or operational limitations.
- `assumptions` *(array, required)*: Fallback assumptions applied during scoring.
- `dataGaps` *(array, required)*: Missing inputs affecting recommendation precision.
- `recommendations` *(array, required)*: Ranked list of crop recommendations:
  - `cropId` *(string)*: Unique crop key.
  - `cropName` *(string)*: Display name.
  - `rank` *(integer)*: 1-indexed suitability rank.
  - `totalScore` *(number, 0..1)*: Weighted overall score.
  - `agronomicSuitability` *(number, 0..1)*: Soil, climate, and season compatibility score.
  - `profitabilityProxy` *(number, 0..1)*: Relative profitability index.
  - `waterCompatibility` *(number, 0..1)*: Crop water need vs availability score.
  - `estimatedDurationDays` *(number)*: Days from sowing to harvest.
  - `estimatedInvestmentInr` *(MoneyRange)*: Estimated cost range (`lower`, `expected`, `upper`).
  - `investmentBasis` *(string)*: `PER_HECTARE` or `TOTAL_FARM`.
  - `riskLevel` *(string)*: Risk classification (`LOW`, `MEDIUM`, `HIGH`).

---

### 5.3 Yield Prediction Service API

- **Endpoint URL**: `/yield-prediction/predict` (or `POST /api/v1/yield-prediction`)
- **HTTP Method**: `POST`
- **JSON Schema (Input)**: [contracts/json-schema/module-inputs/yield-prediction-input.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-inputs/yield-prediction-input.schema.json)
- **JSON Schema (Output)**: [contracts/json-schema/module-outputs/yield-prediction-output.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-outputs/yield-prediction-output.schema.json)
- **TypeScript Type**: `YieldPredictionInput` $\rightarrow$ `YieldPredictionOutput`
- **Description**: Predicts expected crop yield range (kg/ha and total kg) and compares it with district baseline performance.

#### Input Schema (`YieldPredictionInput`)

```json
{
  "requestId": "req-yield-001",
  "farmProfile": { /* CanonicalFarmProfile */ },
  "selectedCrop": {
    "cropId": "paddy",
    "cropName": "Paddy (Rice)"
  }
}
```

##### Field Descriptions (Input):
- `requestId` *(string, required)*: Unique request tracking ID.
- `farmProfile` *(object, required)*: Canonical farm profile object.
- `selectedCrop` *(object, required)*: Object containing `cropId` and `cropName`.

#### Output Schema (`YieldPredictionOutput`)

```json
{
  "meta": {
    "requestId": "req-yield-001",
    "status": "success",
    "schemaVersion": "1.0.0",
    "modelVersion": "yield-baseline-0.1.0",
    "generatedAt": "2026-07-17T10:00:00Z"
  },
  "confidence": { "score": 0.8, "label": "HIGH", "drivers": [] },
  "evidence": [],
  "warnings": [],
  "assumptions": [],
  "dataGaps": [],
  "cropId": "paddy",
  "cropName": "Paddy (Rice)",
  "prediction": {
    "yieldKgPerHa": {
      "lower": 3800,
      "expected": 4200,
      "upper": 4600,
      "unit": "kg/ha"
    },
    "totalYieldKg": {
      "lower": 7600,
      "expected": 8400,
      "upper": 9200,
      "unit": "kg"
    }
  },
  "districtComparison": {
    "districtAverageYieldKgHa": 3950,
    "deltaPct": 6.33
  }
}
```

##### Field Descriptions (Output):
- `cropId` *(string, required)*: Crop identifier.
- `cropName` *(string, required)*: Crop display name.
- `prediction` *(object, required)*:
  - `yieldKgPerHa` *(RangeNumber, required)*: Lower, expected, and upper yield per hectare.
  - `totalYieldKg` *(RangeNumber or null, required)*: Scaled total farm yield (null if farm area is unspecified).
- `districtComparison` *(object, required)*:
  - `districtAverageYieldKgHa` *(number)*: Regional baseline yield.
  - `deltaPct` *(number)*: Percentage deviation from district baseline.

---

### 5.4 Market Intelligence Service API

- **Endpoint URL**: `/market-intelligence/forecast` (or `POST /api/v1/market-intelligence`)
- **HTTP Method**: `POST`
- **JSON Schema (Input)**: [contracts/json-schema/module-inputs/market-intelligence-input.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-inputs/market-intelligence-input.schema.json)
- **JSON Schema (Output)**: [contracts/json-schema/module-outputs/market-intelligence-output.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-outputs/market-intelligence-output.schema.json)
- **TypeScript Type**: `MarketIntelligenceInput` $\rightarrow$ `MarketIntelligenceOutput`
- **Description**: Forecasts market prices, supply arrival volumes, and buyer demand across nearby markets.

#### Input Schema (`MarketIntelligenceInput`)

```json
{
  "requestId": "req-market-001",
  "farmProfile": { /* CanonicalFarmProfile */ },
  "selectedCrop": {
    "cropId": "paddy",
    "cropName": "Paddy (Rice)"
  },
  "expectedHarvestDate": "2026-11-15",
  "predictedYieldKg": 8400
}
```

##### Field Descriptions (Input):
- `requestId` *(string, required)*: Request correlation ID.
- `farmProfile` *(object, required)*: Enriched farm profile.
- `selectedCrop` *(object, required)*: Selected crop (`cropId`, `cropName`).
- `expectedHarvestDate` *(string date, optional)*: Estimated harvest completion date.
- `predictedYieldKg` *(number or null, optional)*: Total expected harvest quantity in kg.

#### Output Schema (`MarketIntelligenceOutput`)

```json
{
  "meta": {
    "requestId": "req-market-001",
    "status": "success",
    "schemaVersion": "1.0.0",
    "modelVersion": "market-forecast-0.1.0",
    "generatedAt": "2026-07-17T10:00:00Z"
  },
  "confidence": { "score": 0.82, "label": "HIGH", "drivers": [] },
  "evidence": [],
  "warnings": [],
  "assumptions": [],
  "dataGaps": [],
  "cropId": "paddy",
  "cropName": "Paddy (Rice)",
  "marketForecasts": [
    {
      "marketId": "mkt-thanjavur",
      "marketName": "Thanjavur APMC",
      "district": "Thanjavur",
      "distanceKm": 14.2,
      "currentPriceInrPerKg": 21.5,
      "forecastPriceInrPerKg": {
        "lower": 22.0,
        "expected": 23.8,
        "upper": 25.0,
        "unit": "INR/kg"
      },
      "arrivalsKg": 45000,
      "estimatedDemandKg": 60000,
      "freshnessHours": 4,
      "confidenceScore": 0.85,
      "recommendedSellDate": "2026-11-20"
    }
  ]
}
```

##### Field Descriptions (Output):
- `marketForecasts` *(array, required)*: List of nearby market forecasts:
  - `marketId` *(string)*: Unique market identifier.
  - `marketName` *(string)*: Display name of the mandi/market.
  - `district` *(string)*: Market district location.
  - `distanceKm` *(number)*: Distance from farm in kilometers.
  - `currentPriceInrPerKg` *(number)*: Latest observed spot price.
  - `forecastPriceInrPerKg` *(RangeNumber)*: Predicted price range on target date.
  - `arrivalsKg` *(number or null)*: Estimated current/forecasted supply arrival volume.
  - `estimatedDemandKg` *(number or null)*: Estimated buyer demand volume.
  - `freshnessHours` *(number)*: Age of underlying price observation in hours.
  - `confidenceScore` *(number, 0..1)*: Market forecast confidence.
  - `recommendedSellDate` *(string date or null)*: Optimal date to execute sale.

---

### 5.5 Allocation Engine Service API

- **Endpoint URL**: `/allocation-engine/optimize` (or `POST /api/v1/allocation-engine`)
- **HTTP Method**: `POST`
- **JSON Schema (Input)**: [contracts/json-schema/module-inputs/allocation-engine-input.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-inputs/allocation-engine-input.schema.json)
- **JSON Schema (Output)**: [contracts/json-schema/module-outputs/allocation-engine-output.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-outputs/allocation-engine-output.schema.json)
- **TypeScript Type**: `AllocationEngineInput` $\rightarrow$ `AllocationEngineOutput`
- **Description**: Generates an optimized crop distribution schedule across available markets and harvest windows to maximize net farm income after transport and storage costs.

#### Input Schema (`AllocationEngineInput`)

```json
{
  "requestId": "req-alloc-001",
  "farmProfile": { /* CanonicalFarmProfile */ },
  "selectedCrop": { "cropId": "paddy", "cropName": "Paddy (Rice)" },
  "yieldPrediction": { /* YieldPredictionOutput */ },
  "marketIntelligence": { /* MarketIntelligenceOutput */ },
  "householdReserveKg": 400
}
```

##### Field Descriptions (Input):
- `requestId` *(string, required)*: Request ID.
- `farmProfile` *(object, required)*: Canonical farm profile.
- `selectedCrop` *(object, required)*: Selected crop information.
- `yieldPrediction` *(object, required)*: Valid output payload from Yield Prediction service.
- `marketIntelligence` *(object, required)*: Valid output payload from Market Intelligence service.
- `householdReserveKg` *(number, optional)*: Crop quantity reserved for family consumption (subtracted before commercial allocation).

#### Output Schema (`AllocationEngineOutput`)

```json
{
  "meta": {
    "requestId": "req-alloc-001",
    "status": "success",
    "schemaVersion": "1.0.0",
    "modelVersion": "allocation-opt-0.1.0",
    "generatedAt": "2026-07-17T10:00:00Z"
  },
  "confidence": { "score": 0.84, "label": "HIGH", "drivers": [] },
  "evidence": [],
  "warnings": [],
  "assumptions": [],
  "dataGaps": [],
  "cropId": "paddy",
  "cropName": "Paddy (Rice)",
  "availableQuantityKg": 8400,
  "allocatedQuantityKg": 8000,
  "allocationPlan": [
    {
      "date": "2026-11-20",
      "marketId": "mkt-thanjavur",
      "quantityKg": 8000,
      "expectedPriceInrPerKg": 23.8,
      "transportCostInr": 3200,
      "storageCostInr": 0,
      "expectedNetRevenueInr": 187200,
      "rationalePoints": [
        "Optimal price peak forecast on Nov 20",
        "Direct transport minimizes storage degradation"
      ]
    }
  ],
  "baselineComparison": {
    "baselineStrategy": "Sell 100% immediately at nearest market (Thanjavur APMC)",
    "baselineNetRevenueInr": 168800,
    "optimizedNetRevenueInr": 187200,
    "improvementInr": 18400,
    "improvementPct": 10.9
  }
}
```

##### Field Descriptions (Output):
- `availableQuantityKg` *(number, required)*: Total crop quantity available.
- `allocatedQuantityKg` *(number, required)*: Total quantity allocated for sale.
- `allocationPlan` *(array, required)*: Actionable distribution schedule:
  - `date` *(string date)*: Target sale date.
  - `marketId` *(string)*: Target market ID.
  - `quantityKg` *(number)*: Quantity to sell.
  - `expectedPriceInrPerKg` *(number)*: Anticipated sale price.
  - `transportCostInr` *(number)*: Estimated transport expenditure.
  - `storageCostInr` *(number)*: Estimated holding/storage expenditure.
  - `expectedNetRevenueInr` *(number)*: Net revenue earned (`(quantity * price) - transport - storage`).
  - `rationalePoints` *(string[])*: Decision reasons.
- `baselineComparison` *(object, required)*: Revenue optimization gain analysis relative to standard immediate sale.

---

### 5.6 Irrigation Advisory Service API

- **Endpoint URL**: `/irrigation-advisory/advise` (or `POST /api/v1/irrigation-advisory`)
- **HTTP Method**: `POST`
- **JSON Schema (Input)**: [contracts/json-schema/module-inputs/irrigation-advisory-input.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-inputs/irrigation-advisory-input.schema.json)
- **JSON Schema (Output)**: [contracts/json-schema/module-outputs/irrigation-advisory-output.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-outputs/irrigation-advisory-output.schema.json)
- **TypeScript Type**: `IrrigationAdvisoryInput` $\rightarrow$ `IrrigationAdvisoryOutput`
- **Description**: Recommends optimal watering schedule, depth, and frequency based on crop growth stage, soil moisture index, and evapotranspiration rates.

#### Input Schema (`IrrigationAdvisoryInput`)

```json
{
  "requestId": "req-irrig-001",
  "farmProfile": { /* CanonicalFarmProfile */ },
  "selectedCrop": { "cropId": "paddy", "cropName": "Paddy (Rice)" },
  "cropStage": "VEGETATIVE"
}
```

##### Field Descriptions (Input):
- `requestId` *(string, required)*: Request ID.
- `farmProfile` *(object, required)*: Canonical farm profile.
- `selectedCrop` *(object, required)*: Selected crop (`cropId`, `cropName`).
- `cropStage` *(string, required)*: Current growth stage (e.g. `SOWING`, `VEGETATIVE`, `FLOWERING`, `MATURITY`).

#### Output Schema (`IrrigationAdvisoryOutput`)

```json
{
  "meta": {
    "requestId": "req-irrig-001",
    "status": "success",
    "schemaVersion": "1.0.0",
    "modelVersion": "irrigation-water-balance-0.1.0",
    "generatedAt": "2026-07-17T10:00:00Z"
  },
  "confidence": { "score": 0.78, "label": "HIGH", "drivers": [] },
  "evidence": [],
  "warnings": [],
  "assumptions": [],
  "dataGaps": [],
  "cropId": "paddy",
  "cropName": "Paddy (Rice)",
  "cropStage": "VEGETATIVE",
  "irrigationRecommendation": {
    "recommendedAction": "Maintain 3-5 cm standing water layer.",
    "nextIrrigationDate": "2026-07-20",
    "recommendedWaterDepthMm": 40,
    "recommendedFrequencyDays": 4,
    "irrigationRisk": "LOW"
  },
  "signals": {
    "rainfallForecastMm": 12.5,
    "referenceEvapotranspirationMmDay": 4.8,
    "soilMoistureIndex": 0.65,
    "waterReliability": {
      "valueType": "STRING",
      "value": "HIGH",
      "sourceType": "FARMER",
      "sourceStatus": "AVAILABLE",
      "confidence": 0.9
    }
  }
}
```

##### Field Descriptions (Output):
- `cropId` *(string, required)*: Crop ID.
- `cropName` *(string, required)*: Crop name.
- `cropStage` *(string, required)*: Growth stage.
- `irrigationRecommendation` *(object, required)*:
  - `recommendedAction` *(string)*: Plain language irrigation advice.
  - `nextIrrigationDate` *(string date or null)*: Recommended date for next watering.
  - `recommendedWaterDepthMm` *(number or null)*: Target water depth application in mm.
  - `recommendedFrequencyDays` *(number or null)*: Interval between irrigations in days.
  - `irrigationRisk` *(string)*: Water stress risk level (`LOW`, `MEDIUM`, `HIGH`).
- `signals` *(object, required)*: Supporting environmental parameters (`rainfallForecastMm`, `referenceEvapotranspirationMmDay`, `soilMoistureIndex`, `waterReliability`).

---

### 5.7 Fertilizer Advisory Service API

- **Endpoint URL**: `/fertilizer-advisory/advise` (or `POST /api/v1/fertilizer-advisory`)
- **HTTP Method**: `POST`
- **JSON Schema (Input)**: [contracts/json-schema/module-inputs/fertilizer-advisory-input.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-inputs/fertilizer-advisory-input.schema.json)
- **JSON Schema (Output)**: [contracts/json-schema/module-outputs/fertilizer-advisory-output.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-outputs/fertilizer-advisory-output.schema.json)
- **TypeScript Type**: `FertilizerAdvisoryInput` $\rightarrow$ `FertilizerAdvisoryOutput`
- **Description**: Recommends macro and micro nutrient dosages (N-P-K) and commercial fertilizer application plans adjusted for soil health card tests or spatial soil estimates.

#### Input Schema (`FertilizerAdvisoryInput`)

```json
{
  "requestId": "req-fert-001",
  "farmProfile": { /* CanonicalFarmProfile */ },
  "selectedCrop": { "cropId": "paddy", "cropName": "Paddy (Rice)" },
  "cropStage": "BASAL",
  "targetYieldKgHa": 4500
}
```

##### Field Descriptions (Input):
- `requestId` *(string, required)*: Request ID.
- `farmProfile` *(object, required)*: Canonical farm profile.
- `selectedCrop` *(object, required)*: Target crop.
- `cropStage` *(string, required)*: Application timing stage (e.g. `BASAL`, `TILLERING`, `PANICLE_INITIATION`).
- `targetYieldKgHa` *(number or null, optional)*: Desired yield target in kg/ha.

#### Output Schema (`FertilizerAdvisoryOutput`)

```json
{
  "meta": {
    "requestId": "req-fert-001",
    "status": "success",
    "schemaVersion": "1.0.0",
    "modelVersion": "fertilizer-npk-0.1.0",
    "generatedAt": "2026-07-17T10:00:00Z"
  },
  "confidence": { "score": 0.88, "label": "HIGH", "drivers": ["Measured Soil Health Card pH"] },
  "evidence": [],
  "warnings": [],
  "assumptions": [],
  "dataGaps": [],
  "cropId": "paddy",
  "cropName": "Paddy (Rice)",
  "cropStage": "BASAL",
  "nutrientPlan": [
    {
      "nutrientId": "N",
      "nutrientName": "Nitrogen",
      "recommendedDoseKgHa": 50,
      "confidenceScore": 0.9,
      "rationale": "Basal application calculated for medium soil nitrogen status."
    },
    {
      "nutrientId": "P2O5",
      "nutrientName": "Phosphorus",
      "recommendedDoseKgHa": 25,
      "confidenceScore": 0.9,
      "rationale": "Full phosphorus basal dose recommended."
    }
  ],
  "productGuidance": [
    {
      "fertilizerName": "Urea (46% N)",
      "doseKgHa": 55,
      "timingWindowDays": 0,
      "applicationMethod": "Broadcasting during final land preparation"
    },
    {
      "fertilizerName": "DAP (18-46-0)",
      "doseKgHa": 54,
      "timingWindowDays": 0,
      "applicationMethod": "Basal application prior to transplanting"
    }
  ]
}
```

##### Field Descriptions (Output):
- `nutrientPlan` *(array, required)*: Recommended elemental nutrient dosages:
  - `nutrientId` *(string)*: Chemical symbol (`N`, `P2O5`, `K2O`, `Zn`, etc.).
  - `nutrientName` *(string)*: Display name.
  - `recommendedDoseKgHa` *(number or null)*: Recommended quantity in kg/ha.
  - `confidenceScore` *(number, 0..1)*: Nutrient dosage confidence score.
  - `rationale` *(string)*: Agronomic explanation.
- `productGuidance` *(array, required)*: Specific commercial fertilizer recommendations:
  - `fertilizerName` *(string)*: Product brand/generic name.
  - `doseKgHa` *(number or null)*: Product dose rate in kg/ha.
  - `timingWindowDays` *(number or null)*: Days relative to current stage.
  - `applicationMethod` *(string)*: Application instructions (e.g. broadcasting, fertigation, foliar spray).

---

### 5.8 Explainability Engine Service API

- **Endpoint URL**: `/explainability-engine/explain` (or `POST /api/v1/explainability-engine`)
- **HTTP Method**: `POST`
- **JSON Schema (Input)**: [contracts/json-schema/module-inputs/explainability-engine-input.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-inputs/explainability-engine-input.schema.json)
- **JSON Schema (Output)**: [contracts/json-schema/module-outputs/explainability-engine-output.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/module-outputs/explainability-engine-output.schema.json)
- **TypeScript Type**: `ExplainabilityEngineInput` $\rightarrow$ `ExplainabilityEngineOutput`
- **Description**: Synthesizes advisory outputs across all modules, identifies contradictory signals, structures an overall farmer action plan, and presents clarifying questions to improve decision confidence.

#### Input Schema (`ExplainabilityEngineInput`)

```json
{
  "requestId": "req-explain-001",
  "farmProfile": { /* CanonicalFarmProfile */ },
  "cropRecommendation": { /* CropRecommendationOutput */ },
  "yieldPrediction": { /* YieldPredictionOutput */ },
  "marketIntelligence": { /* MarketIntelligenceOutput */ },
  "allocationEngine": { /* AllocationEngineOutput */ },
  "irrigationAdvisory": { /* IrrigationAdvisoryOutput */ },
  "fertilizerAdvisory": { /* FertilizerAdvisoryOutput */ }
}
```

##### Field Descriptions (Input):
- `requestId` *(string, required)*: Correlation request ID.
- `farmProfile` *(object, required)*: Canonical farm profile.
- `cropRecommendation` *(object, optional)*: Output payload from Crop Recommendation.
- `yieldPrediction` *(object, optional)*: Output payload from Yield Prediction.
- `marketIntelligence` *(object, optional)*: Output payload from Market Intelligence.
- `allocationEngine` *(object, optional)*: Output payload from Allocation Engine.
- `irrigationAdvisory` *(object, optional)*: Output payload from Irrigation Advisory.
- `fertilizerAdvisory` *(object, optional)*: Output payload from Fertilizer Advisory.

#### Output Schema (`ExplainabilityEngineOutput`)

```json
{
  "meta": {
    "requestId": "req-explain-001",
    "status": "success",
    "schemaVersion": "1.0.0",
    "modelVersion": "explainability-synth-0.1.0",
    "generatedAt": "2026-07-17T10:00:00Z"
  },
  "confidence": { "score": 0.85, "label": "HIGH", "drivers": [] },
  "evidence": [],
  "warnings": [],
  "assumptions": [],
  "dataGaps": [],
  "finalRecommendation": {
    "cropId": "paddy",
    "cropName": "Paddy (Rice)",
    "summary": "Paddy is recommended for Kharif season due to optimal soil pH (6.8) and high market demand at Thanjavur APMC.",
    "actionPlan": [
      "1. Apply basal dose of 54 kg/ha DAP during final plowing.",
      "2. Irrigate on 2026-07-20 to maintain 3-5 cm standing water.",
      "3. Plan harvest for mid-November and execute sale on Nov 20 at Thanjavur APMC."
    ]
  },
  "moduleSummaries": [
    {
      "moduleId": "CROP_RECOMMENDATION",
      "confidenceLabel": "HIGH",
      "topReasons": ["Strong agronomic match for Kharif season"]
    },
    {
      "moduleId": "ALLOCATION_ENGINE",
      "confidenceLabel": "HIGH",
      "topReasons": ["Staggered market delivery increases net revenue by 10.9%"]
    }
  ],
  "contradictorySignals": [
    "High market demand requires rapid harvest, but soil moisture levels may delay machinery entry."
  ],
  "questionsToImproveConfidence": [
    "Do you have access to on-farm cold storage facilities?",
    "Can you provide a recent Soil Health Card for micro-nutrient precision?"
  ]
}
```

##### Field Descriptions (Output):
- `finalRecommendation` *(object, required)*:
  - `cropId` *(string or null)*: Top selected crop ID.
  - `cropName` *(string or null)*: Top selected crop display name.
  - `summary` *(string)*: Executive decision narrative.
  - `actionPlan` *(string[])*: Chronological, prioritized steps for the farmer.
- `moduleSummaries` *(array, required)*: Key highlights per service (`moduleId`, `confidenceLabel`, `topReasons`).
- `contradictorySignals` *(string[], required)*: Discrepancies or trade-offs between advisory modules.
- `questionsToImproveConfidence` *(string[], required)*: Highest-value questions to ask the user to eliminate data gaps.

---

## 6. Structure of Canonical Farm Profile (`CanonicalFarmProfile`)

The canonical profile is the foundational input for all services. Its schema is located at [contracts/json-schema/canonical-farm-profile.schema.json](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/json-schema/canonical-farm-profile.schema.json) and defined in TypeScript at [contracts/types/canonical-farm-profile.ts](file:///c:/Users/SYED/Desktop/Hackathon/AI-Agriculture-Decision-System/contracts/types/canonical-farm-profile.ts).

### Top-Level Fields

| Field | Type | Presence | Description |
| --- | --- | --- | --- |
| `profileId` | `string` | Required | Unique profile identifier (e.g. `farm-a1b2c3d4e5f6`). |
| `schemaVersion` | `string` | Required | Contract version (e.g. `"1.0.0"`). |
| `createdAt` | `string (ISO Date-Time)` | Required | Creation timestamp. |
| `lastUpdatedAt` | `string (ISO Date-Time)` | Required | Last update timestamp. |
| `location` | `object` | Required | Primary location coordinates (`latitude`, `longitude`). |
| `seasonContext` | `object` | Required | Season determination, sowing/harvest window predictions. |
| `supportedCatalog` | `object` | Required | Supported crops (`crops`) and markets (`markets`) in the region. |
| `locationDerived` | `object` | Required | System-enriched location data (Admin, Terrain, Soil, Climate, Market, Water). |
| `optionalFarmerProfile` | `object` | Required | Farmer-declared survey responses and soil test card values. |
| `completeness` | `object` | Required | Quality and completeness scores (0.0 to 1.0) for each downstream engine. |

---

## 7. Codebase Files & Schema Map

```
AI-Agriculture-Decision-System/
├── contracts/
│   ├── schema-registry.json
│   ├── json-schema/
│   │   ├── canonical-farm-profile.schema.json
│   │   ├── common.schema.json
│   │   ├── service-error-output.schema.json
│   │   ├── module-inputs/
│   │   │   ├── crop-recommendation-input.schema.json
│   │   │   ├── yield-prediction-input.schema.json
│   │   │   ├── market-intelligence-input.schema.json
│   │   │   ├── allocation-engine-input.schema.json
│   │   │   ├── irrigation-advisory-input.schema.json
│   │   │   ├── fertilizer-advisory-input.schema.json
│   │   │   └── explainability-engine-input.schema.json
│   │   └── module-outputs/
│   │       ├── crop-recommendation-output.schema.json
│   │       ├── yield-prediction-output.schema.json
│   │       ├── market-intelligence-output.schema.json
│   │       ├── allocation-engine-output.schema.json
│   │       ├── irrigation-advisory-output.schema.json
│   │       ├── fertilizer-advisory-output.schema.json
│   │       └── explainability-engine-output.schema.json
│   └── types/
│       ├── index.ts
│       ├── common.ts
│       ├── canonical-farm-profile.ts
│       └── modules.ts
├── backend/
│   └── farm-profile-enrichment/
│       ├── server.mjs
│       ├── service.mjs
│       └── adapters.mjs
├── ml-services/
│   └── crop-recommendation/
│       ├── service.mjs
│       └── crop-rules.mjs
└── mocks/
    ├── fixture-manifest.json
    ├── farm-profiles/
    ├── model-inputs/
    └── model-outputs/
```
