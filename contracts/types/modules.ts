import type { CanonicalFarmProfile } from "./canonical-farm-profile";
import type {
  AssumptionItem,
  ConfidenceBlock,
  DataGapItem,
  EvidenceItem,
  FieldValue,
  MoneyRange,
  RangeNumber,
  ResponseMeta,
  WarningItem
} from "./common";

export interface CropRecommendationInput {
  requestId: string;
  farmProfile: CanonicalFarmProfile;
  candidateCropIds?: string[];
}

export interface YieldPredictionInput {
  requestId: string;
  farmProfile: CanonicalFarmProfile;
  selectedCrop: {
    cropId: string;
    cropName: string;
  };
}

export interface MarketIntelligenceInput {
  requestId: string;
  farmProfile: CanonicalFarmProfile;
  selectedCrop: {
    cropId: string;
    cropName: string;
  };
  expectedHarvestDate?: string;
  predictedYieldKg?: number | null;
}

export interface AllocationEngineInput {
  requestId: string;
  farmProfile: CanonicalFarmProfile;
  selectedCrop: {
    cropId: string;
    cropName: string;
  };
  yieldPrediction: YieldPredictionOutput;
  marketIntelligence: MarketIntelligenceOutput;
  householdReserveKg?: number;
}

export interface IrrigationAdvisoryInput {
  requestId: string;
  farmProfile: CanonicalFarmProfile;
  selectedCrop: {
    cropId: string;
    cropName: string;
  };
  cropStage: string;
}

export interface FertilizerAdvisoryInput {
  requestId: string;
  farmProfile: CanonicalFarmProfile;
  selectedCrop: {
    cropId: string;
    cropName: string;
  };
  cropStage: string;
  targetYieldKgHa?: number | null;
}

export interface ExplainabilityEngineInput {
  requestId: string;
  farmProfile: CanonicalFarmProfile;
  cropRecommendation?: CropRecommendationOutput;
  yieldPrediction?: YieldPredictionOutput;
  marketIntelligence?: MarketIntelligenceOutput;
  allocationEngine?: AllocationEngineOutput;
  irrigationAdvisory?: IrrigationAdvisoryOutput;
  fertilizerAdvisory?: FertilizerAdvisoryOutput;
}

export interface OutputEnvelope {
  meta: ResponseMeta;
  confidence: ConfidenceBlock;
  evidence: EvidenceItem[];
  warnings: WarningItem[];
  assumptions: AssumptionItem[];
  dataGaps: DataGapItem[];
}

export interface CropRecommendationOutput extends OutputEnvelope {
  recommendations: Array<{
    cropId: string;
    cropName: string;
    rank: number;
    totalScore: number;
    agronomicSuitability: number;
    profitabilityProxy: number;
    waterCompatibility: number;
    estimatedDurationDays: number;
    estimatedInvestmentInr: MoneyRange;
    investmentBasis: "PER_HECTARE" | "TOTAL_FARM";
    riskLevel: "LOW" | "MEDIUM" | "HIGH";
  }>;
}

export interface YieldPredictionOutput extends OutputEnvelope {
  cropId: string;
  cropName: string;
  prediction: {
    yieldKgPerHa: RangeNumber;
    totalYieldKg: RangeNumber | null;
  };
  districtComparison: {
    districtAverageYieldKgHa: number;
    deltaPct: number;
  };
}

export interface MarketIntelligenceOutput extends OutputEnvelope {
  cropId: string;
  cropName: string;
  marketForecasts: Array<{
    marketId: string;
    marketName: string;
    district: string;
    distanceKm: number;
    currentPriceInrPerKg: number;
    forecastPriceInrPerKg: RangeNumber;
    arrivalsKg: number | null;
    estimatedDemandKg: number | null;
    freshnessHours: number;
    confidenceScore: number;
    recommendedSellDate: string | null;
  }>;
}

export interface AllocationEngineOutput extends OutputEnvelope {
  cropId: string;
  cropName: string;
  availableQuantityKg: number;
  allocatedQuantityKg: number;
  allocationPlan: Array<{
    date: string;
    marketId: string;
    quantityKg: number;
    expectedPriceInrPerKg: number;
    transportCostInr: number;
    storageCostInr: number;
    expectedNetRevenueInr: number;
    rationalePoints: string[];
  }>;
  baselineComparison: {
    baselineStrategy: string;
    baselineNetRevenueInr: number;
    optimizedNetRevenueInr: number;
    improvementInr: number;
    improvementPct: number;
  };
}

export interface IrrigationAdvisoryOutput extends OutputEnvelope {
  cropId: string;
  cropName: string;
  cropStage: string;
  irrigationRecommendation: {
    recommendedAction: string;
    nextIrrigationDate: string | null;
    recommendedWaterDepthMm: number | null;
    recommendedFrequencyDays: number | null;
    irrigationRisk: "LOW" | "MEDIUM" | "HIGH";
  };
  signals: {
    rainfallForecastMm: number | null;
    referenceEvapotranspirationMmDay: number | null;
    soilMoistureIndex: number | null;
    waterReliability: FieldValue<string> | null;
  };
}

export interface FertilizerAdvisoryOutput extends OutputEnvelope {
  cropId: string;
  cropName: string;
  cropStage: string;
  nutrientPlan: Array<{
    nutrientId: string;
    nutrientName: string;
    recommendedDoseKgHa: number | null;
    confidenceScore: number;
    rationale: string;
  }>;
  productGuidance: Array<{
    fertilizerName: string;
    doseKgHa: number | null;
    timingWindowDays: number | null;
    applicationMethod: string;
  }>;
}

export interface ExplainabilityEngineOutput extends OutputEnvelope {
  finalRecommendation: {
    cropId: string | null;
    cropName: string | null;
    summary: string;
    actionPlan: string[];
  };
  moduleSummaries: Array<{
    moduleId: string;
    confidenceLabel: string;
    topReasons: string[];
  }>;
  contradictorySignals: string[];
  questionsToImproveConfidence: string[];
}
