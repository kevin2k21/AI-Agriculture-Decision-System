import {
  createContractValidator,
  formatValidationErrors,
  schemaIdForPath
} from "../../scripts/lib/contract-validator.mjs";
import {
  CROP_RULES,
  CROP_RULES_REVIEW_STATUS,
  CROP_RULES_VERSION,
  SCORE_WEIGHTS
} from "./crop-rules.mjs";

const MODEL_VERSION = `crop-weighted-baseline-0.1.0+${CROP_RULES_VERSION}`;
const ajv = createContractValidator();
const inputValidator = ajv.getSchema(
  schemaIdForPath(
    "contracts/json-schema/module-inputs/crop-recommendation-input.schema.json"
  )
);
const outputValidator = ajv.getSchema(
  schemaIdForPath(
    "contracts/json-schema/module-outputs/crop-recommendation-output.schema.json"
  )
);

export class InvalidCropRecommendationRequestError extends Error {
  constructor(message) {
    super(message);
    this.name = "InvalidCropRecommendationRequestError";
  }
}

export class CropRecommendationService {
  constructor({ clock = () => new Date() } = {}) {
    this.clock = clock;
  }

  recommend(request) {
    if (!inputValidator?.(request)) {
      throw new InvalidCropRecommendationRequestError(
        formatValidationErrors(inputValidator?.errors)
      );
    }

    const profile = request.farmProfile;
    const recommendations = selectCandidates(
      profile,
      request.candidateCropIds
    )
      .map((crop) => scoreCrop(crop, profile))
      .filter(Boolean)
      .sort(
        (left, right) =>
          right.totalScore - left.totalScore ||
          left.cropId.localeCompare(right.cropId)
      )
      .map((recommendation, index) => ({
        ...recommendation,
        rank: index + 1
      }));

    const confidenceScore = clamp(
      profile.completeness.cropRecommendationScore ?? 0
    );
    const warnings = buildWarnings(profile, recommendations);
    const dataGaps = buildDataGaps(profile);
    const output = {
      meta: {
        requestId: request.requestId,
        status:
          warnings.length > 0 || dataGaps.length > 0 ? "partial" : "success",
        schemaVersion: "1.0.0",
        modelVersion: MODEL_VERSION,
        generatedAt: this.clock().toISOString()
      },
      confidence: {
        score: confidenceScore,
        label: confidenceLabel(confidenceScore),
        drivers: confidenceDrivers(profile)
      },
      evidence: buildEvidence(profile, recommendations[0]),
      warnings,
      assumptions: buildAssumptions(profile),
      dataGaps,
      recommendations
    };

    if (!outputValidator?.(output)) {
      throw new Error(
        `Crop recommendation output violated its contract:\n${formatValidationErrors(
          outputValidator?.errors
        )}`
      );
    }

    return output;
  }
}

function selectCandidates(profile, requestedIds) {
  const supported = new Map(
    profile.supportedCatalog.crops.map((crop) => [crop.cropId, crop])
  );
  const requested = [...new Set(requestedIds ?? [...supported.keys()])];
  const excluded = new Set(
    fieldValue(profile.optionalFarmerProfile.cropPreferences?.excludedCrops) ?? []
  );

  return requested
    .filter((cropId) => supported.has(cropId) && CROP_RULES[cropId])
    .filter((cropId) => !excluded.has(cropId))
    .map((cropId) => ({
      cropId,
      cropName: supported.get(cropId).cropName,
      rule: CROP_RULES[cropId]
    }));
}

function scoreCrop(crop, profile) {
  const maxDuration = fieldValue(
    profile.optionalFarmerProfile.cropPreferences?.maxCropDurationDays
  );
  if (
    maxDuration !== null &&
    maxDuration !== undefined &&
    crop.rule.durationDays > maxDuration
  ) {
    return null;
  }

  const season = fieldValue(profile.seasonContext.derivedSeason);
  if (season !== null && !crop.rule.seasons.includes(season)) {
    return null;
  }
  const ph = fieldValue(profile.locationDerived.soilEstimate.ph);
  const rainfall = fieldValue(
    profile.locationDerived.climate.historicalSeasonalRainfallMm
  );
  const texture = fieldValue(profile.locationDerived.soilEstimate.texture);
  const seasonScore = crop.rule.seasons.includes(season) ? 1 : 0;
  const phScore = rangeCompatibility(ph, crop.rule.phRange);
  const rainfallScore = rangeCompatibility(rainfall, crop.rule.rainfallRangeMm);
  const textureScore =
    texture === null
      ? 0.5
      : crop.rule.preferredTextures.includes(texture)
        ? 1
        : 0.45;
  const agronomicSuitability = average([
    seasonScore,
    phScore,
    rainfallScore,
    textureScore
  ]);
  const regionalPerformance = regionalScore(crop.cropId, profile);
  const waterCompatibility = waterScore(crop.rule.waterNeed, profile);
  const affordability = affordabilityScore(crop.rule, profile);
  const marketAvailability =
    (fieldValue(profile.locationDerived.marketContext.nearbyMarkets) ?? [])
      .length > 0
      ? 0.8
      : 0.2;
  const farmerPreference = preferenceScore(crop.cropId, profile);
  const totalScore = clamp(
    agronomicSuitability * SCORE_WEIGHTS.agronomic +
      regionalPerformance * SCORE_WEIGHTS.regionalPerformance +
      waterCompatibility * SCORE_WEIGHTS.waterCompatibility +
      affordability * SCORE_WEIGHTS.affordability +
      marketAvailability * SCORE_WEIGHTS.marketAvailability +
      farmerPreference * SCORE_WEIGHTS.farmerPreference -
      dataQualityPenalty(profile)
  );
  const areaHa = fieldValue(
    profile.optionalFarmerProfile.farmDetails?.totalAreaHa
  );
  const hasArea = typeof areaHa === "number" && areaHa > 0;
  const scale = hasArea ? areaHa : 1;
  const [lower, expected, upper] = crop.rule.investmentInrHa;

  return {
    cropId: crop.cropId,
    cropName: crop.cropName,
    rank: 0,
    totalScore: round(totalScore),
    agronomicSuitability: round(agronomicSuitability),
    profitabilityProxy: round(
      regionalPerformance * 0.45 +
        marketAvailability * 0.35 +
        affordability * 0.2
    ),
    waterCompatibility: round(waterCompatibility),
    estimatedDurationDays: crop.rule.durationDays,
    estimatedInvestmentInr: {
      currency: "INR",
      lower: roundMoney(lower * scale),
      expected: roundMoney(expected * scale),
      upper: roundMoney(upper * scale)
    },
    investmentBasis: hasArea ? "TOTAL_FARM" : "PER_HECTARE",
    riskLevel: riskLevel(crop.rule.baseRisk, totalScore, waterCompatibility)
  };
}

function regionalScore(cropId, profile) {
  const dominant =
    fieldValue(profile.locationDerived.regionalAgriculture.dominantCrops) ?? [];
  const baselines =
    fieldValue(
      profile.locationDerived.regionalAgriculture.districtYieldBaselines
    ) ?? {};
  const yields = Object.values(baselines).filter(Number.isFinite);
  const maxYield = yields.length > 0 ? Math.max(...yields) : null;
  const yieldScore =
    maxYield && Number.isFinite(baselines[cropId])
      ? baselines[cropId] / maxYield
      : 0.5;
  return clamp(yieldScore * 0.6 + (dominant.includes(cropId) ? 0.4 : 0.1));
}

function waterScore(waterNeed, profile) {
  const stress = String(
    fieldValue(profile.locationDerived.waterContext.waterStressSignal) ??
      "unknown"
  ).toLowerCase();
  const reliability = String(
    fieldValue(
      profile.optionalFarmerProfile.waterResources?.waterReliability
    ) ?? "unknown"
  ).toLowerCase();
  const stressScores = {
    low: { LOW: 1, MEDIUM: 0.9, HIGH: 0.8 },
    moderate: { LOW: 0.9, MEDIUM: 0.72, HIGH: 0.48 },
    high: { LOW: 0.7, MEDIUM: 0.45, HIGH: 0.2 },
    unknown: { LOW: 0.65, MEDIUM: 0.5, HIGH: 0.35 }
  };
  const reliabilityAdjustment =
    {
      high: 0.12,
      reliable: 0.12,
      moderate: 0,
      low: -0.18,
      unreliable: -0.18,
      unknown: 0
    }[reliability] ?? 0;

  return clamp(
    (stressScores[stress] ?? stressScores.unknown)[waterNeed] +
      reliabilityAdjustment
  );
}

function affordabilityScore(rule, profile) {
  const budget = fieldValue(
    profile.optionalFarmerProfile.finance?.maxInvestmentInr
  );
  const area =
    fieldValue(profile.optionalFarmerProfile.farmDetails?.totalAreaHa) ?? 1;
  if (typeof budget !== "number") return 0.5;
  return clamp(budget / (rule.investmentInrHa[1] * area));
}

function preferenceScore(cropId, profile) {
  const willing = fieldValue(
    profile.optionalFarmerProfile.cropPreferences?.willingCrops
  );
  if (!Array.isArray(willing) || willing.length === 0) return 0.5;
  return willing.includes(cropId) ? 1 : 0.25;
}

function dataQualityPenalty(profile) {
  const climate = profile.locationDerived.climate.forecastRainfallMm14d;
  const soil = profile.locationDerived.soilEstimate.ph;
  let penalty = 0;
  if (climate.sourceStatus === "FALLBACK_USED") penalty += 0.05;
  if (climate.value === null) penalty += 0.08;
  if (soil.sourceStatus === "ESTIMATED") penalty += 0.03;
  return penalty;
}

function buildEvidence(profile, topCrop) {
  if (!topCrop) return [];
  const waterSourceFields = [
    "locationDerived.waterContext.waterStressSignal"
  ];
  if (
    fieldValue(
      profile.optionalFarmerProfile.waterResources?.waterReliability
    ) !== null
  ) {
    waterSourceFields.push(
      "optionalFarmerProfile.waterResources.waterReliability"
    );
  }

  return [
    {
      sourceModule: "CROP_RECOMMENDATION",
      feature: "agronomic_suitability",
      direction: topCrop.agronomicSuitability >= 0.7 ? "POSITIVE" : "NEUTRAL",
      importance: 0.4,
      valueSnapshot: topCrop.agronomicSuitability,
      narrativeHint: `${topCrop.cropName} was evaluated against season, soil pH, rainfall, and texture rules.`,
      sourceFields: [
        "seasonContext.derivedSeason",
        "locationDerived.soilEstimate.ph",
        "locationDerived.climate.historicalSeasonalRainfallMm",
        "locationDerived.soilEstimate.texture"
      ]
    },
    {
      sourceModule: "CROP_RECOMMENDATION",
      feature: "water_compatibility",
      direction: topCrop.waterCompatibility >= 0.7 ? "POSITIVE" : "CONSTRAINT",
      importance: 0.15,
      valueSnapshot: topCrop.waterCompatibility,
      narrativeHint: `${topCrop.cropName} water demand was compared with regional water stress and reported reliability.`,
      sourceFields: waterSourceFields
    }
  ];
}

function buildWarnings(profile, recommendations) {
  const warnings = [];
  if (CROP_RULES_REVIEW_STATUS === "PENDING_AGRONOMIST_REVIEW") {
    warnings.push({
      code: "AGRONOMY_REVIEW_PENDING",
      message:
        "Crop thresholds are a development baseline pending review by a qualified Tamil Nadu agronomist.",
      severity: "HIGH",
      relatedFields: []
    });
  }
  if (
    profile.locationDerived.climate.forecastRainfallMm14d.sourceStatus ===
    "FALLBACK_USED"
  ) {
    warnings.push({
      code: "STALE_OPERATIONAL_CLIMATE",
      message:
        "Operational weather uses a pinned development snapshot; rankings must be refreshed before farm use.",
      severity: "HIGH",
      relatedFields: [
        "locationDerived.climate.forecastRainfallMm14d",
        "locationDerived.climate.forecastTemperatureC14d"
      ]
    });
  }
  if (recommendations.length === 0) {
    warnings.push({
      code: "NO_FEASIBLE_CROP",
      message:
        "No supported crop satisfied the supplied candidate and duration constraints.",
      severity: "HIGH",
      relatedFields: [
        "candidateCropIds",
        "optionalFarmerProfile.cropPreferences.maxCropDurationDays"
      ]
    });
  }
  return warnings;
}

function buildDataGaps(profile) {
  const gaps = [];
  if (
    fieldValue(profile.optionalFarmerProfile.farmDetails?.totalAreaHa) === null
  ) {
    gaps.push({
      field: "optionalFarmerProfile.farmDetails.totalAreaHa",
      reason: "Farm area was not provided.",
      impact: "Investment is shown per hectare instead of for the total farm.",
      recommendedAction: "Provide the cultivable area in hectares."
    });
  }
  if (
    fieldValue(
      profile.optionalFarmerProfile.waterResources?.waterReliability
    ) === null
  ) {
    gaps.push({
      field: "optionalFarmerProfile.waterResources.waterReliability",
      reason: "Farm-level water reliability was not provided.",
      impact: "Water compatibility relies on a regional stress signal.",
      recommendedAction: "Provide the water source and its reliability."
    });
  }
  if (
    fieldValue(profile.optionalFarmerProfile.finance?.maxInvestmentInr) === null
  ) {
    gaps.push({
      field: "optionalFarmerProfile.finance.maxInvestmentInr",
      reason: "Maximum investment was not provided.",
      impact: "Affordability uses a neutral score.",
      recommendedAction: "Provide the maximum seasonal investment."
    });
  }
  return gaps;
}

function buildAssumptions(profile) {
  if (
    fieldValue(profile.optionalFarmerProfile.finance?.maxInvestmentInr) !== null
  ) {
    return [];
  }
  return [
    {
      assumption: "Affordability is neutral when no farmer budget is supplied.",
      impact: "Capital-intensive crops are not strongly penalized.",
      confidencePenalty: 0.05
    }
  ];
}

function confidenceDrivers(profile) {
  const drivers = [
    `Farm-profile completeness ${Math.round(
      profile.completeness.cropRecommendationScore * 100
    )}%`
  ];
  drivers.push(
    profile.locationDerived.soilEstimate.ph.sourceType === "SOIL_HEALTH_CARD"
      ? "Measured Soil Health Card pH"
      : "Location-estimated soil values"
  );
  drivers.push(
    profile.locationDerived.climate.forecastRainfallMm14d.sourceStatus ===
      "FALLBACK_USED"
      ? "Pinned operational weather fallback"
      : "Operational weather available"
  );
  return drivers;
}

function fieldValue(field) {
  return field?.value ?? null;
}

function rangeCompatibility(value, [minimum, maximum]) {
  if (typeof value !== "number") return 0.5;
  if (value >= minimum && value <= maximum) return 1;
  const tolerance = (maximum - minimum) * 0.5;
  const distance = value < minimum ? minimum - value : value - maximum;
  return clamp(1 - distance / tolerance);
}

function riskLevel(baseRisk, totalScore, waterCompatibility) {
  if (totalScore < 0.45 || waterCompatibility < 0.4) return "HIGH";
  if (baseRisk === "LOW" && totalScore >= 0.75) return "LOW";
  return "MEDIUM";
}

function confidenceLabel(score) {
  if (score >= 0.9) return "VERY_HIGH";
  if (score >= 0.75) return "HIGH";
  if (score >= 0.55) return "MODERATE";
  if (score >= 0.35) return "LOW";
  return "VERY_LOW";
}

function average(values) {
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function round(value) {
  return Math.round(value * 100) / 100;
}

function roundMoney(value) {
  return Math.round(value / 100) * 100;
}
