import { THANJAVUR_REGION } from "./data/thanjavur.mjs";

const SECTION_FIELD_TYPES = {
  admin: {
    countryCode: "STRING",
    state: "STRING",
    district: "STRING",
    subDistrict: "STRING",
    village: "STRING",
    postalCode: "STRING",
    timezone: "STRING",
    agroClimaticZone: "STRING"
  },
  terrain: {
    elevationM: "NUMBER",
    slopePercent: "NUMBER",
    aspectDegrees: "NUMBER",
    terrainClass: "STRING",
    drainageClass: "STRING",
    floodRisk: "STRING",
    erosionRisk: "STRING"
  },
  soilEstimate: {
    soilClass: "STRING",
    texture: "STRING",
    ph: "NUMBER",
    organicCarbonPct: "NUMBER",
    nitrogenKgHa: "NUMBER",
    phosphorusKgHa: "NUMBER",
    potassiumKgHa: "NUMBER",
    cationExchangeCapacity: "NUMBER",
    bulkDensityGcc: "NUMBER",
    waterHoldingCapacityMmPerM: "NUMBER",
    salinity: "STRING",
    soilDepthCm: "NUMBER"
  },
  climate: {
    currentTemperatureC: "NUMBER",
    currentHumidityPct: "NUMBER",
    forecastRainfallMm14d: "NUMBER",
    forecastTemperatureC14d: "NUMBER",
    historicalSeasonalRainfallMm: "NUMBER",
    historicalSeasonalTemperatureC: "NUMBER",
    referenceEvapotranspirationMmDay: "NUMBER",
    seasonalOutlook: "STRING"
  },
  regionalAgriculture: {
    dominantCrops: "STRING_ARRAY",
    districtYieldBaselines: "OBJECT",
    districtAreaProduction: "OBJECT",
    historicalCropRiskSignals: "OBJECT"
  },
  marketContext: {
    nearbyMarkets: "OBJECT",
    nearestWarehouseDistanceKm: "NUMBER",
    nearestColdStorageDistanceKm: "NUMBER",
    roadAccessibility: "STRING"
  },
  waterContext: {
    groundwaterStatus: "STRING",
    surfaceWaterProximity: "STRING",
    districtSoilMoistureIndex: "NUMBER",
    droughtSignal: "STRING",
    waterStressSignal: "STRING"
  }
};

export class UnsupportedEnrichmentLocationError extends Error {
  constructor(message) {
    super(message);
    this.name = "UnsupportedEnrichmentLocationError";
  }
}

export class StaticSectionAdapter {
  constructor({ name, sections, region = THANJAVUR_REGION, includeCatalog = false }) {
    this.name = name;
    this.sections = sections;
    this.region = region;
    this.includeCatalog = includeCatalog;
  }

  async enrich({ retrievedAt }) {
    const locationDerived = {};
    for (const sectionName of this.sections) {
      locationDerived[sectionName] = materializeSection(
        sectionName,
        this.region.sections[sectionName],
        retrievedAt
      );
    }

    if (locationDerived.marketContext?.nearbyMarkets) {
      locationDerived.marketContext.nearbyMarkets.value = structuredClone(
        this.region.catalog.markets
      );
    }

    return {
      locationDerived,
      ...(this.includeCatalog
        ? { supportedCatalog: structuredClone(this.region.catalog) }
        : {})
    };
  }
}

export class EnrichmentPipeline {
  constructor({
    region = THANJAVUR_REGION,
    adapters = createDefaultSourceAdapters(region),
    timeoutMs = 1_500
  } = {}) {
    this.region = region;
    this.adapters = adapters;
    this.timeoutMs = timeoutMs;
  }

  async enrich({ location, observationDate, retrievedAt }) {
    if (!supportsLocation(this.region, location)) {
      throw new UnsupportedEnrichmentLocationError(
        `The thin MVP currently supports locations within ${this.region.supportRadiusKm} km of Thanjavur, Tamil Nadu.`
      );
    }

    const result = emptyEnrichment(retrievedAt);
    const context = { location, observationDate, retrievedAt };

    await Promise.all(
      this.adapters.map(async (adapter) => {
        try {
          const fragment = await withTimeout(
            adapter.enrich(context),
            this.timeoutMs,
            `${adapter.name} timed out`
          );
          mergeFragment(result, fragment);
        } catch (error) {
          markAdapterFailure(result, adapter, error, retrievedAt);
        }
      })
    );

    return result;
  }
}

export function createDefaultSourceAdapters(region = THANJAVUR_REGION) {
  return [
    new StaticSectionAdapter({
      name: "boundary",
      sections: ["admin"],
      region
    }),
    new StaticSectionAdapter({
      name: "land",
      sections: ["terrain", "soilEstimate"],
      region
    }),
    new StaticSectionAdapter({
      name: "climate",
      sections: ["climate"],
      region
    }),
    new StaticSectionAdapter({
      name: "regional-agriculture",
      sections: ["regionalAgriculture"],
      region
    }),
    new StaticSectionAdapter({
      name: "markets",
      sections: ["marketContext"],
      region,
      includeCatalog: true
    }),
    new StaticSectionAdapter({
      name: "water",
      sections: ["waterContext"],
      region
    })
  ];
}

function emptyEnrichment(retrievedAt) {
  return {
    schemaVersion: "1.0.0",
    supportedCatalog: { crops: [], markets: [] },
    locationDerived: Object.fromEntries(
      Object.entries(SECTION_FIELD_TYPES).map(([sectionName, fields]) => [
        sectionName,
        Object.fromEntries(
          Object.entries(fields).map(([fieldName, valueType]) => [
            fieldName,
            unavailableField(
              valueType,
              retrievedAt,
              "No enrichment adapter returned this field."
            )
          ])
        )
      ])
    )
  };
}

function materializeSection(sectionName, descriptors, retrievedAt) {
  const fieldTypes = SECTION_FIELD_TYPES[sectionName];
  return Object.fromEntries(
    Object.entries(fieldTypes).map(([fieldName, valueType]) => [
      fieldName,
      materializeField(descriptors?.[fieldName], valueType, retrievedAt)
    ])
  );
}

function materializeField(descriptor, valueType, retrievedAt) {
  if (!descriptor) {
    return unavailableField(valueType, retrievedAt, "The source extract omitted this field.");
  }

  return {
    valueType,
    value: structuredClone(descriptor.value),
    ...(descriptor.unit === null ? {} : { unit: descriptor.unit }),
    sourceType: descriptor.sourceType,
    sourceName: descriptor.sourceName,
    sourceStatus: descriptor.sourceStatus,
    confidence: descriptor.confidence,
    observedAt: descriptor.observedAt ?? null,
    retrievedAt,
    derivedFrom: [],
    notes: descriptor.notes
  };
}

function unavailableField(valueType, retrievedAt, notes) {
  return {
    valueType,
    value: null,
    sourceType: "UNKNOWN",
    sourceName: null,
    sourceStatus: "UNAVAILABLE",
    confidence: null,
    observedAt: null,
    retrievedAt,
    derivedFrom: [],
    notes
  };
}

function mergeFragment(target, fragment) {
  if (fragment.supportedCatalog) {
    target.supportedCatalog = fragment.supportedCatalog;
  }
  for (const [sectionName, section] of Object.entries(
    fragment.locationDerived ?? {}
  )) {
    target.locationDerived[sectionName] = {
      ...target.locationDerived[sectionName],
      ...section
    };
  }
}

function markAdapterFailure(target, adapter, error, retrievedAt) {
  const reason = `${adapter.name} adapter failed: ${error.message}`;
  for (const sectionName of adapter.sections ?? []) {
    const fields = SECTION_FIELD_TYPES[sectionName];
    target.locationDerived[sectionName] = Object.fromEntries(
      Object.entries(fields).map(([fieldName, valueType]) => [
        fieldName,
        unavailableField(valueType, retrievedAt, reason)
      ])
    );
  }
}

function withTimeout(promise, timeoutMs, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function supportsLocation(region, location) {
  return haversineDistanceKm(location, region.centre) <= region.supportRadiusKm;
}

function haversineDistanceKm(left, right) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const deltaLatitude = radians(right.latitude - left.latitude);
  const deltaLongitude = radians(right.longitude - left.longitude);
  const a =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(radians(left.latitude)) *
      Math.cos(radians(right.latitude)) *
      Math.sin(deltaLongitude / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
