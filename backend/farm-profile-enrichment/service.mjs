import { createHash } from "node:crypto";
import {
  createContractValidator,
  formatValidationErrors,
  schemaIdForPath
} from "../../scripts/lib/contract-validator.mjs";
import {
  EnrichmentPipeline,
  UnsupportedEnrichmentLocationError
} from "./adapters.mjs";

const contractValidator = createContractValidator().getSchema(
  schemaIdForPath("contracts/json-schema/canonical-farm-profile.schema.json")
);

const MODULE_FIELDS = {
  cropRecommendationScore: [
    "seasonContext.derivedSeason",
    "locationDerived.admin.district",
    "locationDerived.admin.agroClimaticZone",
    "locationDerived.soilEstimate.texture",
    "locationDerived.soilEstimate.ph",
    "locationDerived.climate.forecastRainfallMm14d",
    "locationDerived.climate.historicalSeasonalRainfallMm",
    "locationDerived.regionalAgriculture.dominantCrops",
    "locationDerived.marketContext.nearbyMarkets",
    "locationDerived.waterContext.waterStressSignal"
  ],
  yieldPredictionScore: [
    "locationDerived.admin.district",
    "locationDerived.climate.historicalSeasonalRainfallMm",
    "locationDerived.climate.historicalSeasonalTemperatureC",
    "locationDerived.regionalAgriculture.districtYieldBaselines",
    "optionalFarmerProfile.farmDetails.totalAreaHa",
    "optionalFarmerProfile.farmHistory.previousYieldKgHa"
  ],
  marketIntelligenceScore: [
    "locationDerived.marketContext.nearbyMarkets",
    "locationDerived.regionalAgriculture.dominantCrops",
    "locationDerived.admin.district",
    "optionalFarmerProfile.logistics.transportAvailable"
  ],
  allocationScore: [
    "optionalFarmerProfile.farmDetails.totalAreaHa",
    "optionalFarmerProfile.logistics.transportAvailable",
    "optionalFarmerProfile.logistics.transportCapacityKg",
    "optionalFarmerProfile.logistics.storageAvailable"
  ],
  irrigationScore: [
    "locationDerived.climate.forecastRainfallMm14d",
    "locationDerived.climate.referenceEvapotranspirationMmDay",
    "locationDerived.soilEstimate.waterHoldingCapacityMmPerM",
    "locationDerived.waterContext.waterStressSignal",
    "optionalFarmerProfile.waterResources.waterSourceType",
    "optionalFarmerProfile.waterResources.irrigationMethod"
  ],
  fertilizerScore: [
    "locationDerived.soilEstimate.ph",
    "locationDerived.soilEstimate.organicCarbonPct",
    "optionalFarmerProfile.soilHealthCard.testDate",
    "optionalFarmerProfile.soilHealthCard.nitrogenKgHa",
    "optionalFarmerProfile.soilHealthCard.phosphorusKgHa",
    "optionalFarmerProfile.soilHealthCard.potassiumKgHa"
  ],
  explainabilityScore: [
    "locationDerived.admin.district",
    "seasonContext.derivedSeason",
    "locationDerived.soilEstimate.ph",
    "locationDerived.climate.forecastRainfallMm14d",
    "locationDerived.marketContext.nearbyMarkets",
    "optionalFarmerProfile.farmDetails.totalAreaHa"
  ]
};

const OPTIONAL_HIGH_VALUE_FIELDS = [
  "optionalFarmerProfile.farmDetails.totalAreaHa",
  "optionalFarmerProfile.soilHealthCard",
  "optionalFarmerProfile.waterResources.waterSourceType",
  "optionalFarmerProfile.finance.maxInvestmentInr",
  "optionalFarmerProfile.logistics.transportCapacityKg",
  "optionalFarmerProfile.farmHistory.previousYieldKgHa"
];

export class InvalidProfileRequestError extends Error {
  constructor(message) {
    super(message);
    this.name = "InvalidProfileRequestError";
  }
}

export class UnsupportedLocationError extends Error {
  constructor(message) {
    super(message);
    this.name = "UnsupportedLocationError";
  }
}

export class FarmProfileEnrichmentService {
  constructor({
    adapter = new EnrichmentPipeline(),
    clock = () => new Date()
  } = {}) {
    this.adapter = adapter;
    this.clock = clock;
  }

  async createProfile(request) {
    validateRequest(request);

    const location = {
      latitude: request.latitude,
      longitude: request.longitude
    };
    const now = this.clock().toISOString();
    let enrichment;
    try {
      enrichment = await this.adapter.enrich({
        location,
        observationDate: request.observationDate,
        retrievedAt: now
      });
    } catch (error) {
      if (error instanceof UnsupportedEnrichmentLocationError) {
        throw new UnsupportedLocationError(error.message);
      }
      throw error;
    }

    const profile = {
      profileId: stableProfileId(location),
      schemaVersion: enrichment.schemaVersion,
      createdAt: now,
      lastUpdatedAt: now,
      location,
      seasonContext: buildSeasonContext(request.observationDate, now),
      supportedCatalog: enrichment.supportedCatalog,
      locationDerived: enrichment.locationDerived,
      optionalFarmerProfile: structuredClone(
        request.optionalFarmerProfile ?? {}
      ),
      completeness: {}
    };

    applyMeasuredSoilOverrides(profile, now);
    profile.completeness = calculateCompleteness(profile);

    if (!contractValidator?.(profile)) {
      throw new InvalidProfileRequestError(
        "The supplied farmer profile does not satisfy the canonical contract:\n" +
          formatValidationErrors(contractValidator?.errors)
      );
    }

    return profile;
  }
}

function validateRequest(request) {
  if (!request || typeof request !== "object" || Array.isArray(request)) {
    throw new InvalidProfileRequestError("Request body must be an object.");
  }

  if (
    typeof request.latitude !== "number" ||
    !Number.isFinite(request.latitude) ||
    request.latitude < -90 ||
    request.latitude > 90
  ) {
    throw new InvalidProfileRequestError(
      "latitude must be a finite number between -90 and 90."
    );
  }

  if (
    typeof request.longitude !== "number" ||
    !Number.isFinite(request.longitude) ||
    request.longitude < -180 ||
    request.longitude > 180
  ) {
    throw new InvalidProfileRequestError(
      "longitude must be a finite number between -180 and 180."
    );
  }

  const parsedObservationDate =
    typeof request.observationDate === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(request.observationDate)
      ? new Date(`${request.observationDate}T00:00:00Z`)
      : null;
  if (
    !parsedObservationDate ||
    Number.isNaN(parsedObservationDate.valueOf()) ||
    parsedObservationDate.toISOString().slice(0, 10) !== request.observationDate
  ) {
    throw new InvalidProfileRequestError(
      "observationDate must be a valid ISO calendar date (YYYY-MM-DD)."
    );
  }

  if (
    request.optionalFarmerProfile !== undefined &&
    (!request.optionalFarmerProfile ||
      typeof request.optionalFarmerProfile !== "object" ||
      Array.isArray(request.optionalFarmerProfile))
  ) {
    throw new InvalidProfileRequestError(
      "optionalFarmerProfile must be an object when supplied."
    );
  }
}

function stableProfileId(location) {
  const key = `${location.latitude.toFixed(6)},${location.longitude.toFixed(6)}`;
  const digest = createHash("sha256").update(key).digest("hex").slice(0, 16);
  return `farm-${digest}`;
}

function buildSeasonContext(observationDate, retrievedAt) {
  const month = Number(observationDate.slice(5, 7));
  const season =
    month >= 6 && month <= 9 ? "KHARIF" : month >= 10 || month <= 1 ? "RABI" : "ZAID";
  const windows = {
    KHARIF: { sowing: [7, 21, 35], harvest: [90, 115, 140] },
    RABI: { sowing: [5, 18, 30], harvest: [95, 120, 150] },
    ZAID: { sowing: [7, 20, 32], harvest: [75, 100, 130] }
  }[season];

  return {
    observationDate,
    derivedSeason: {
      valueType: "STRING",
      value: season,
      sourceType: "MANUAL_RULE",
      sourceName: "tamil-nadu-season-deriver-v1",
      sourceStatus: "AVAILABLE",
      confidence: 0.82,
      observedAt: null,
      retrievedAt,
      derivedFrom: [
        "location.latitude",
        "location.longitude",
        "seasonContext.observationDate"
      ],
      notes: "Derived from a versioned Tamil Nadu MVP season rule."
    },
    seasonConfidence: {
      score: 0.82,
      label: "HIGH",
      drivers: ["observation date", "Tamil Nadu seasonal calendar"]
    },
    sowingWindow: {
      lower: windows.sowing[0],
      expected: windows.sowing[1],
      upper: windows.sowing[2],
      unit: "days_from_observation"
    },
    harvestWindow: {
      lower: windows.harvest[0],
      expected: windows.harvest[1],
      upper: windows.harvest[2],
      unit: "days_from_observation"
    }
  };
}

function applyMeasuredSoilOverrides(profile, retrievedAt) {
  const card = profile.optionalFarmerProfile.soilHealthCard;
  if (!card) return;

  const mappings = [
    ["ph", "ph"],
    ["organicCarbonPct", "organicCarbonPct"],
    ["nitrogenKgHa", "nitrogenKgHa"],
    ["phosphorusKgHa", "phosphorusKgHa"],
    ["potassiumKgHa", "potassiumKgHa"]
  ];

  for (const [cardField, soilField] of mappings) {
    const measurement = card[cardField];
    if (!isAvailableFieldValue(measurement)) continue;

    profile.locationDerived.soilEstimate[soilField] = {
      ...structuredClone(measurement),
      sourceType: "SOIL_HEALTH_CARD",
      sourceName: measurement.sourceName ?? "farmer-provided Soil Health Card",
      sourceStatus: "AVAILABLE",
      confidence: measurement.confidence ?? 0.95,
      retrievedAt,
      derivedFrom: [
        `optionalFarmerProfile.soilHealthCard.${cardField}`
      ],
      notes: measurement.notes ?? "Measured value overrides the spatial estimate."
    };
  }
}

function calculateCompleteness(profile) {
  const scores = Object.fromEntries(
    Object.entries(MODULE_FIELDS).map(([name, paths]) => [
      name,
      round(
        paths.reduce(
          (total, path) => total + fieldQuality(getAtPath(profile, path)),
          0
        ) / paths.length
      )
    ])
  );

  const compulsoryFieldPaths = collectFieldValuePaths(
    profile.locationDerived,
    "locationDerived"
  );
  const missingCompulsoryFields = compulsoryFieldPaths.filter(
    (path) => !hasValue(getAtPath(profile, path))
  );
  const missingOptionalFields = OPTIONAL_HIGH_VALUE_FIELDS.filter(
    (path) => !hasValue(getAtPath(profile, path))
  );
  const scoreValues = Object.values(scores);

  return {
    overallScore: round(
      scoreValues.reduce((total, score) => total + score, 0) / scoreValues.length
    ),
    ...scores,
    missingCompulsoryFields,
    missingOptionalFields
  };
}

function collectFieldValuePaths(value, prefix) {
  if (isFieldValue(value)) return [prefix];
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];

  return Object.entries(value).flatMap(([key, child]) =>
    collectFieldValuePaths(child, `${prefix}.${key}`)
  );
}

function getAtPath(value, path) {
  return path.split(".").reduce((current, key) => current?.[key], value);
}

function hasValue(value) {
  if (isFieldValue(value)) return isAvailableFieldValue(value);
  return value !== undefined && value !== null;
}

function fieldQuality(value) {
  if (!isAvailableFieldValue(value)) return 0;

  const statusWeight = {
    AVAILABLE: 1,
    ESTIMATED: 0.7,
    FALLBACK_USED: 0.4,
    PENDING_REFRESH: 0.2,
    UNAVAILABLE: 0
  }[value.sourceStatus] ?? 0;
  const confidence = value.confidence ?? 0.5;
  return statusWeight * confidence;
}

function isFieldValue(value) {
  return Boolean(
    value &&
      typeof value === "object" &&
      "valueType" in value &&
      "sourceStatus" in value &&
      "value" in value
  );
}

function isAvailableFieldValue(value) {
  return isFieldValue(value) && value.value !== null;
}

function round(value) {
  return Math.round(value * 100) / 100;
}
