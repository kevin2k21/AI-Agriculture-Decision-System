export type SourceType =
  | "GPS"
  | "FARMER"
  | "SOIL_HEALTH_CARD"
  | "LAB_TEST"
  | "SENSOR"
  | "IMD_API"
  | "NASA_POWER"
  | "ERA5_LAND"
  | "SOILGRIDS"
  | "BHOOMI"
  | "DES"
  | "UPAG"
  | "AGMARKNET"
  | "ENAM"
  | "INDIA_WRIS"
  | "CGWB"
  | "MODEL"
  | "MANUAL_RULE"
  | "UNKNOWN";

export type SourceStatus =
  | "AVAILABLE"
  | "ESTIMATED"
  | "FALLBACK_USED"
  | "UNAVAILABLE"
  | "PENDING_REFRESH";

export type ValueType =
  | "STRING"
  | "NUMBER"
  | "BOOLEAN"
  | "DATE"
  | "STRING_ARRAY"
  | "NUMBER_ARRAY"
  | "OBJECT";

export interface FieldValue<T = unknown> {
  valueType: ValueType;
  value: T | null;
  unit?: string | null;
  sourceType: SourceType;
  sourceName?: string | null;
  sourceStatus: SourceStatus;
  confidence: number | null;
  observedAt?: string | null;
  retrievedAt?: string | null;
  derivedFrom?: string[];
  notes?: string | null;
}

export interface RangeNumber {
  lower: number;
  expected: number;
  upper: number;
  unit?: string | null;
}

export interface MoneyRange {
  currency: "INR";
  lower: number;
  expected: number;
  upper: number;
}

export interface ConfidenceBlock {
  score: number;
  label: "VERY_LOW" | "LOW" | "MODERATE" | "HIGH" | "VERY_HIGH";
  drivers?: string[];
}

export interface EvidenceItem {
  sourceModule:
    | "CROP_RECOMMENDATION"
    | "YIELD_PREDICTION"
    | "MARKET_INTELLIGENCE"
    | "ALLOCATION_ENGINE"
    | "IRRIGATION_ADVISORY"
    | "FERTILIZER_ADVISORY"
    | "EXPLAINABILITY_ENGINE"
    | "CANONICAL_FARM_PROFILE";
  feature: string;
  direction: "POSITIVE" | "NEGATIVE" | "NEUTRAL" | "CONSTRAINT";
  importance: number;
  valueSnapshot?: unknown;
  narrativeHint: string;
  sourceFields?: string[];
}

export interface WarningItem {
  code: string;
  message: string;
  severity: "INFO" | "LOW" | "MEDIUM" | "HIGH";
  relatedFields?: string[];
}

export interface AssumptionItem {
  assumption: string;
  impact: string;
  confidencePenalty?: number | null;
}

export interface DataGapItem {
  field: string;
  reason: string;
  impact: string;
  recommendedAction?: string | null;
}

export interface ResponseMeta {
  requestId: string;
  status: "success" | "partial";
  schemaVersion: string;
  modelVersion: string;
  generatedAt: string;
}

export interface ServiceErrorOutput {
  meta: {
    requestId: string;
    status: "error";
    schemaVersion: string;
    serviceVersion: string;
    generatedAt: string;
  };
  error: {
    code: string;
    message: string;
    retryable: boolean;
    category:
      | "VALIDATION"
      | "DATA_UNAVAILABLE"
      | "MODEL_FAILURE"
      | "UPSTREAM_FAILURE"
      | "TIMEOUT"
      | "INTERNAL";
    fieldErrors?: Array<{
      field: string;
      message: string;
    }>;
    upstreamService?: string | null;
  };
}

export interface CropRef {
  cropId: string;
  cropName: string;
  aliases?: string[];
}

export interface MarketRef {
  marketId: string;
  marketName: string;
  district: string;
  state?: string;
  distanceKm?: number | null;
}
