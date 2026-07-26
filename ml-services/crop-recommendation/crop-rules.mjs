export const CROP_RULES_VERSION = "tn-crop-rules-0.1.0";
export const CROP_RULES_REVIEW_STATUS = "PENDING_AGRONOMIST_REVIEW";

export const CROP_RULES_METADATA = {
  geography: "Thanjavur, Tamil Nadu",
  status: CROP_RULES_REVIEW_STATUS,
  intendedUse: "Development baseline only",
  referenceFamily: "TNAU crop production and contingency references",
  reviewedBy: null
};

export const CROP_RULES = {
  rice: {
    cropName: "Rice",
    seasons: ["KHARIF", "RABI"],
    phRange: [5.5, 7.5],
    rainfallRangeMm: [350, 900],
    preferredTextures: ["clay_loam", "clay", "silty_clay"],
    waterNeed: "HIGH",
    durationDays: 125,
    investmentInrHa: [42000, 50000, 60000],
    baseRisk: "MEDIUM"
  },
  groundnut: {
    cropName: "Groundnut",
    seasons: ["KHARIF", "RABI", "ZAID"],
    phRange: [6, 7.5],
    rainfallRangeMm: [300, 650],
    preferredTextures: ["sandy_loam", "loam", "clay_loam"],
    waterNeed: "LOW",
    durationDays: 115,
    investmentInrHa: [35000, 41000, 48000],
    baseRisk: "MEDIUM"
  },
  maize: {
    cropName: "Maize",
    seasons: ["KHARIF", "RABI"],
    phRange: [5.5, 7.5],
    rainfallRangeMm: [350, 700],
    preferredTextures: ["loam", "clay_loam", "sandy_loam"],
    waterNeed: "MEDIUM",
    durationDays: 105,
    investmentInrHa: [38000, 45000, 54000],
    baseRisk: "MEDIUM"
  }
};

export const SCORE_WEIGHTS = {
  agronomic: 0.4,
  regionalPerformance: 0.2,
  waterCompatibility: 0.15,
  affordability: 0.1,
  marketAvailability: 0.1,
  farmerPreference: 0.05
};
