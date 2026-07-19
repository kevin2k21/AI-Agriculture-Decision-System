import type {
  ConfidenceBlock,
  CropRef,
  FieldValue,
  MarketRef,
  RangeNumber
} from "./common";

export interface CanonicalFarmProfile {
  profileId: string;
  schemaVersion: string;
  createdAt: string;
  lastUpdatedAt: string;
  location: {
    latitude: number;
    longitude: number;
  };
  seasonContext: {
    observationDate: string;
    derivedSeason: FieldValue<string>;
    seasonConfidence: ConfidenceBlock;
    sowingWindow: RangeNumber;
    harvestWindow: RangeNumber;
  };
  supportedCatalog: {
    crops: CropRef[];
    markets: MarketRef[];
  };
  locationDerived: {
    admin: {
      countryCode: FieldValue<string>;
      state: FieldValue<string>;
      district: FieldValue<string>;
      subDistrict: FieldValue<string>;
      village: FieldValue<string>;
      postalCode: FieldValue<string>;
      timezone: FieldValue<string>;
      agroClimaticZone: FieldValue<string>;
    };
    terrain: {
      elevationM: FieldValue<number>;
      slopePercent: FieldValue<number>;
      aspectDegrees: FieldValue<number>;
      terrainClass: FieldValue<string>;
      drainageClass: FieldValue<string>;
      floodRisk: FieldValue<string>;
      erosionRisk: FieldValue<string>;
    };
    soilEstimate: {
      soilClass: FieldValue<string>;
      texture: FieldValue<string>;
      ph: FieldValue<number>;
      organicCarbonPct: FieldValue<number>;
      nitrogenKgHa: FieldValue<number>;
      phosphorusKgHa: FieldValue<number>;
      potassiumKgHa: FieldValue<number>;
      cationExchangeCapacity: FieldValue<number>;
      bulkDensityGcc: FieldValue<number>;
      waterHoldingCapacityMmPerM: FieldValue<number>;
      salinity: FieldValue<string>;
      soilDepthCm: FieldValue<number>;
    };
    climate: {
      currentTemperatureC: FieldValue<number>;
      currentHumidityPct: FieldValue<number>;
      forecastRainfallMm14d: FieldValue<number>;
      forecastTemperatureC14d: FieldValue<number>;
      historicalSeasonalRainfallMm: FieldValue<number>;
      historicalSeasonalTemperatureC: FieldValue<number>;
      referenceEvapotranspirationMmDay: FieldValue<number>;
      seasonalOutlook: FieldValue<string>;
    };
    regionalAgriculture: {
      dominantCrops: FieldValue<string[]>;
      districtYieldBaselines: FieldValue<Record<string, number>>;
      districtAreaProduction: FieldValue<Record<string, unknown>>;
      historicalCropRiskSignals: FieldValue<Record<string, unknown>>;
    };
    marketContext: {
      nearbyMarkets: FieldValue<MarketRef[]>;
      nearestWarehouseDistanceKm: FieldValue<number>;
      nearestColdStorageDistanceKm: FieldValue<number>;
      roadAccessibility: FieldValue<string>;
    };
    waterContext: {
      groundwaterStatus: FieldValue<string>;
      surfaceWaterProximity: FieldValue<string>;
      districtSoilMoistureIndex: FieldValue<number>;
      droughtSignal: FieldValue<string>;
      waterStressSignal: FieldValue<string>;
    };
  };
  optionalFarmerProfile: {
    farmDetails?: {
      totalAreaHa?: FieldValue<number>;
      parcelCount?: FieldValue<number>;
      landTenure?: FieldValue<string>;
    };
    cropPreferences?: {
      willingCrops?: FieldValue<string[]>;
      excludedCrops?: FieldValue<string[]>;
      seedAvailability?: FieldValue<string[]>;
      riskTolerance?: FieldValue<string>;
      maxCropDurationDays?: FieldValue<number>;
    };
    soilHealthCard?: {
      testDate?: FieldValue<string>;
      ph?: FieldValue<number>;
      ec?: FieldValue<number>;
      organicCarbonPct?: FieldValue<number>;
      nitrogenKgHa?: FieldValue<number>;
      phosphorusKgHa?: FieldValue<number>;
      potassiumKgHa?: FieldValue<number>;
    };
    waterResources?: {
      waterSourceType?: FieldValue<string>;
      waterReliability?: FieldValue<string>;
      irrigationMethod?: FieldValue<string>;
      irrigationHoursPerDay?: FieldValue<number>;
      pumpRatingHp?: FieldValue<number>;
      flowRateLpm?: FieldValue<number>;
    };
    finance?: {
      maxInvestmentInr?: FieldValue<number>;
      targetIncomeInr?: FieldValue<number>;
      creditAvailableInr?: FieldValue<number>;
    };
    resources?: {
      laborAvailability?: FieldValue<string>;
      familyLaborAvailability?: FieldValue<boolean>;
      machineryAccess?: FieldValue<string[]>;
    };
    logistics?: {
      transportAvailable?: FieldValue<boolean>;
      transportCapacityKg?: FieldValue<number>;
      transportCostPerTripInr?: FieldValue<number>;
      storageAvailable?: FieldValue<boolean>;
      storageCapacityKg?: FieldValue<number>;
      storageDurationDays?: FieldValue<number>;
    };
    farmHistory?: {
      previousCrop?: FieldValue<string>;
      previousYieldKgHa?: FieldValue<number>;
      historicalYieldSeries?: FieldValue<Array<Record<string, unknown>>>;
      majorProblems?: FieldValue<string[]>;
    };
    farmPractices?: {
      fertilizerHistory?: FieldValue<Array<Record<string, unknown>>>;
      irrigationHistory?: FieldValue<Array<Record<string, unknown>>>;
      cropStageObservation?: FieldValue<string>;
    };
  };
  completeness: {
    overallScore: number;
    cropRecommendationScore: number;
    yieldPredictionScore: number;
    marketIntelligenceScore: number;
    allocationScore: number;
    irrigationScore: number;
    fertilizerScore: number;
    explainabilityScore: number;
    missingCompulsoryFields: string[];
    missingOptionalFields: string[];
  };
}
