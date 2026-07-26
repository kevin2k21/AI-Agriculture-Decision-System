export const THANJAVUR_REGION = {
  id: "tn-thanjavur-v1",
  centre: { latitude: 10.7867, longitude: 79.1378 },
  supportRadiusKm: 75,
  catalog: {
    crops: [
      { cropId: "rice", cropName: "Rice" },
      { cropId: "groundnut", cropName: "Groundnut" },
      { cropId: "maize", cropName: "Maize" }
    ],
    markets: [
      {
        marketId: "tnj-regulated-market",
        marketName: "Thanjavur Regulated Market",
        district: "Thanjavur",
        state: "Tamil Nadu",
        distanceKm: 18
      },
      {
        marketId: "kumbakonam-market",
        marketName: "Kumbakonam Market",
        district: "Thanjavur",
        state: "Tamil Nadu",
        distanceKm: 34
      },
      {
        marketId: "trichy-market",
        marketName: "Tiruchirappalli Market",
        district: "Tiruchirappalli",
        state: "Tamil Nadu",
        distanceKm: 62
      }
    ]
  },
  sections: {
    admin: {
      countryCode: value("IN", "GPS", "static-boundary-v1", 0.99),
      state: value("Tamil Nadu", "GPS", "static-boundary-v1", 0.98),
      district: value("Thanjavur", "GPS", "static-boundary-v1", 0.96),
      subDistrict: value("Thanjavur Taluk", "GPS", "static-boundary-v1", 0.9),
      village: unavailable("GPS", "static-boundary-v1", "Village boundary is not in the MVP extract."),
      postalCode: unavailable("GPS", "static-boundary-v1", "Postal-code lookup is not integrated."),
      timezone: value("Asia/Kolkata", "GPS", "static-boundary-v1", 1),
      agroClimaticZone: value(
        "Cauvery Delta Zone",
        "BHOOMI",
        "tn-agro-climatic-map-v1",
        0.78
      )
    },
    terrain: {
      elevationM: value(58, "BHOOMI", "terrain-extract-v1", 0.81, "m"),
      slopePercent: value(1.8, "BHOOMI", "terrain-extract-v1", 0.8, "%"),
      aspectDegrees: value(132, "BHOOMI", "terrain-extract-v1", 0.66, "degrees"),
      terrainClass: value("nearly_level_plain", "BHOOMI", "terrain-extract-v1", 0.84),
      drainageClass: estimated(
        "moderately_well_drained",
        "BHOOMI",
        "soil-terrain-overlay-v1",
        0.63
      ),
      floodRisk: estimated("medium", "BHOOMI", "flood-overlay-v1", 0.56),
      erosionRisk: estimated("low", "BHOOMI", "erosion-overlay-v1", 0.61)
    },
    soilEstimate: {
      soilClass: estimated(
        "alluvial_clay_loam",
        "SOILGRIDS",
        "soilgrids-thanjavur-v1",
        0.68,
        null,
        "Modeled estimate pending a Soil Health Card."
      ),
      texture: estimated("clay_loam", "SOILGRIDS", "soilgrids-thanjavur-v1", 0.68),
      ph: estimated(6.7, "SOILGRIDS", "soilgrids-thanjavur-v1", 0.59, "pH"),
      organicCarbonPct: estimated(
        0.71,
        "SOILGRIDS",
        "soilgrids-thanjavur-v1",
        0.54,
        "%"
      ),
      nitrogenKgHa: estimated(
        285,
        "SOILGRIDS",
        "soilgrids-thanjavur-v1",
        0.41,
        "kg/ha",
        "Screening estimate only; not agronomic available nitrogen."
      ),
      phosphorusKgHa: unavailable(
        "SOILGRIDS",
        "soilgrids-thanjavur-v1",
        "A defensible location-only phosphorus value is unavailable.",
        "kg/ha"
      ),
      potassiumKgHa: unavailable(
        "SOILGRIDS",
        "soilgrids-thanjavur-v1",
        "A defensible location-only potassium value is unavailable.",
        "kg/ha"
      ),
      cationExchangeCapacity: estimated(
        17.8,
        "SOILGRIDS",
        "soilgrids-thanjavur-v1",
        0.55,
        "cmol(+)/kg"
      ),
      bulkDensityGcc: estimated(
        1.34,
        "SOILGRIDS",
        "soilgrids-thanjavur-v1",
        0.57,
        "g/cc"
      ),
      waterHoldingCapacityMmPerM: estimated(
        165,
        "SOILGRIDS",
        "soilgrids-thanjavur-v1",
        0.49,
        "mm/m"
      ),
      salinity: estimated("low", "SOILGRIDS", "soilgrids-thanjavur-v1", 0.42),
      soilDepthCm: estimated(120, "BHOOMI", "soil-depth-map-v1", 0.62, "cm")
    },
    climate: {
      currentTemperatureC: fallback(
        31.4,
        "IMD_API",
        "imd-pinned-snapshot-v1",
        0.45,
        "C"
      ),
      currentHumidityPct: fallback(
        76,
        "IMD_API",
        "imd-pinned-snapshot-v1",
        0.45,
        "%"
      ),
      forecastRainfallMm14d: fallback(
        86,
        "IMD_API",
        "imd-pinned-snapshot-v1",
        0.35,
        "mm"
      ),
      forecastTemperatureC14d: fallback(
        32,
        "IMD_API",
        "imd-pinned-snapshot-v1",
        0.35,
        "C"
      ),
      historicalSeasonalRainfallMm: value(
        412,
        "NASA_POWER",
        "nasa-power-historical-v1",
        0.86,
        "mm"
      ),
      historicalSeasonalTemperatureC: value(
        29.2,
        "NASA_POWER",
        "nasa-power-historical-v1",
        0.86,
        "C"
      ),
      referenceEvapotranspirationMmDay: value(
        4.8,
        "ERA5_LAND",
        "era5-land-et0-v1",
        0.69,
        "mm/day"
      ),
      seasonalOutlook: fallback(
        "near_normal_rainfall",
        "IMD_API",
        "imd-pinned-snapshot-v1",
        0.32
      )
    },
    regionalAgriculture: {
      dominantCrops: value(
        ["rice", "groundnut", "maize"],
        "DES",
        "district-crop-statistics-v1",
        0.87
      ),
      districtYieldBaselines: value(
        { rice: 4650, groundnut: 2350, maize: 5200 },
        "UPAG",
        "district-yield-baseline-v1",
        0.82,
        "kg/ha"
      ),
      districtAreaProduction: value(
        {
          rice: { areaHa: 102300, productionTonnes: 476400 },
          groundnut: { areaHa: 12400, productionTonnes: 29140 },
          maize: { areaHa: 9100, productionTonnes: 47320 }
        },
        "DES",
        "district-production-baseline-v1",
        0.8
      ),
      historicalCropRiskSignals: value(
        {
          rice: "flood_sensitive",
          groundnut: "rainfall_variability_sensitive",
          maize: "heat_stress_sensitive"
        },
        "UPAG",
        "regional-crop-risk-rules-v1",
        0.66
      )
    },
    marketContext: {
      nearbyMarkets: value(
        null,
        "AGMARKNET",
        "market-catalog-v1",
        0.9
      ),
      nearestWarehouseDistanceKm: estimated(
        21,
        "ENAM",
        "market-infrastructure-v1",
        0.53,
        "km"
      ),
      nearestColdStorageDistanceKm: estimated(
        29,
        "ENAM",
        "market-infrastructure-v1",
        0.47,
        "km"
      ),
      roadAccessibility: estimated(
        "good",
        "BHOOMI",
        "road-access-overlay-v1",
        0.72
      )
    },
    waterContext: {
      groundwaterStatus: value(
        "semi_critical",
        "CGWB",
        "groundwater-status-v1",
        0.74
      ),
      surfaceWaterProximity: value(
        "cauvery_canal_network_within_service_area",
        "INDIA_WRIS",
        "surface-water-overlay-v1",
        0.7,
        null,
        "Regional proximity only; not proof of farm access."
      ),
      districtSoilMoistureIndex: value(
        0.58,
        "INDIA_WRIS",
        "district-soil-moisture-v1",
        0.61,
        "0_to_1"
      ),
      droughtSignal: value("low", "INDIA_WRIS", "district-drought-signal-v1", 0.63),
      waterStressSignal: value(
        "moderate",
        "CGWB",
        "regional-water-stress-v1",
        0.57
      )
    }
  }
};

function value(
  rawValue,
  sourceType,
  sourceName,
  confidence,
  unit = null,
  notes = null
) {
  return {
    value: rawValue,
    unit,
    sourceType,
    sourceName,
    sourceStatus: "AVAILABLE",
    confidence,
    notes
  };
}

function estimated(
  rawValue,
  sourceType,
  sourceName,
  confidence,
  unit = null,
  notes = null
) {
  return {
    ...value(rawValue, sourceType, sourceName, confidence, unit, notes),
    sourceStatus: "ESTIMATED"
  };
}

function unavailable(sourceType, sourceName, notes, unit = null) {
  return {
    value: null,
    unit,
    sourceType,
    sourceName,
    sourceStatus: "UNAVAILABLE",
    confidence: null,
    notes
  };
}

function fallback(rawValue, sourceType, sourceName, confidence, unit = null) {
  return {
    ...value(
      rawValue,
      sourceType,
      sourceName,
      confidence,
      unit,
      "Pinned July 2026 development snapshot; replace with a live operational adapter."
    ),
    sourceStatus: "FALLBACK_USED",
    observedAt: "2026-07-17T10:00:00Z"
  };
}
