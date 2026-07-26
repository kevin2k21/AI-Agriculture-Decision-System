import assert from "node:assert/strict";
import test from "node:test";
import {
  createContractValidator,
  schemaIdForPath
} from "../scripts/lib/contract-validator.mjs";
import {
  FarmProfileEnrichmentService,
  InvalidProfileRequestError,
  UnsupportedLocationError
} from "../backend/farm-profile-enrichment/service.mjs";
import {
  EnrichmentPipeline,
  createDefaultSourceAdapters
} from "../backend/farm-profile-enrichment/adapters.mjs";
import { createFarmProfileServer } from "../backend/farm-profile-enrichment/server.mjs";

const FIXED_TIME = new Date("2026-07-26T08:30:00.000Z");
const service = new FarmProfileEnrichmentService({
  clock: () => FIXED_TIME
});

test("creates a contract-valid location-only profile", async () => {
  const profile = await service.createProfile({
    latitude: 10.7867,
    longitude: 79.1378,
    observationDate: "2026-07-26"
  });

  const ajv = createContractValidator();
  const validate = ajv.getSchema(
    schemaIdForPath("contracts/json-schema/canonical-farm-profile.schema.json")
  );

  assert.ok(validate);
  assert.equal(validate(profile), true, JSON.stringify(validate.errors, null, 2));
  assert.equal(profile.locationDerived.admin.district.value, "Thanjavur");
  assert.equal(profile.seasonContext.derivedSeason.value, "KHARIF");
  assert.equal(profile.optionalFarmerProfile instanceof Object, true);
  assert.ok(profile.completeness.cropRecommendationScore >= 0.5);
  assert.ok(
    profile.completeness.missingCompulsoryFields.includes(
      "locationDerived.soilEstimate.phosphorusKgHa"
    )
  );
});

test("creates stable IDs and derives seasons from the observation date", async () => {
  const july = await service.createProfile({
    latitude: 10.7867,
    longitude: 79.1378,
    observationDate: "2026-07-26"
  });
  const november = await service.createProfile({
    latitude: 10.7867,
    longitude: 79.1378,
    observationDate: "2026-11-10"
  });

  assert.equal(july.profileId, november.profileId);
  assert.equal(july.seasonContext.derivedSeason.value, "KHARIF");
  assert.equal(november.seasonContext.derivedSeason.value, "RABI");
});

test("measured Soil Health Card values override the spatial estimate", async () => {
  const measuredPh = {
    valueType: "NUMBER",
    value: 7.1,
    unit: "pH",
    sourceType: "FARMER",
    sourceName: "uploaded-card",
    sourceStatus: "AVAILABLE",
    confidence: 0.96,
    observedAt: "2026-06-15T00:00:00Z",
    retrievedAt: "2026-07-26T08:00:00Z",
    derivedFrom: [],
    notes: null
  };
  const profile = await service.createProfile({
    latitude: 10.7867,
    longitude: 79.1378,
    observationDate: "2026-07-26",
    optionalFarmerProfile: {
      soilHealthCard: { ph: measuredPh }
    }
  });

  assert.equal(profile.locationDerived.soilEstimate.ph.value, 7.1);
  assert.equal(
    profile.locationDerived.soilEstimate.ph.sourceType,
    "SOIL_HEALTH_CARD"
  );
  assert.deepEqual(profile.locationDerived.soilEstimate.ph.derivedFrom, [
    "optionalFarmerProfile.soilHealthCard.ph"
  ]);
});

test("returns a contract-valid partial profile when one adapter fails", async () => {
  const adapters = createDefaultSourceAdapters().map((adapter) =>
    adapter.name === "climate"
      ? {
          name: "climate",
          sections: ["climate"],
          enrich: async () => {
            throw new Error("forecast provider unavailable");
          }
        }
      : adapter
  );
  const partialService = new FarmProfileEnrichmentService({
    adapter: new EnrichmentPipeline({ adapters }),
    clock: () => FIXED_TIME
  });

  const profile = await partialService.createProfile({
    latitude: 10.7867,
    longitude: 79.1378,
    observationDate: "2026-07-26"
  });

  assert.equal(
    profile.locationDerived.climate.currentTemperatureC.sourceStatus,
    "UNAVAILABLE"
  );
  assert.match(
    profile.locationDerived.climate.currentTemperatureC.notes,
    /forecast provider unavailable/
  );
  const completeProfile = await service.createProfile({
    latitude: 10.7867,
    longitude: 79.1378,
    observationDate: "2026-07-26"
  });
  assert.ok(
    profile.completeness.cropRecommendationScore <
      completeProfile.completeness.cropRecommendationScore
  );

  const ajv = createContractValidator();
  const validate = ajv.getSchema(
    schemaIdForPath("contracts/json-schema/canonical-farm-profile.schema.json")
  );
  assert.equal(validate(profile), true, JSON.stringify(validate.errors, null, 2));
});

test("rejects invalid and unsupported requests", async () => {
  await assert.rejects(
    service.createProfile({
      latitude: 91,
      longitude: 79.1378,
      observationDate: "2026-07-26"
    }),
    InvalidProfileRequestError
  );
  await assert.rejects(
    service.createProfile({
      latitude: 10.7867,
      longitude: 79.1378,
      observationDate: "2026-02-31"
    }),
    InvalidProfileRequestError
  );
  await assert.rejects(
    service.createProfile({
      latitude: 10.7867,
      longitude: 79.1378,
      observationDate: "2026-07-26",
      optionalFarmerProfile: {
        unknownGroup: {}
      }
    }),
    InvalidProfileRequestError
  );
  await assert.rejects(
    service.createProfile({
      latitude: 13.0827,
      longitude: 80.2707,
      observationDate: "2026-07-26"
    }),
    UnsupportedLocationError
  );
});

test("serves enrichment over HTTP", async (t) => {
  const server = createFarmProfileServer({ service });
  server.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(
    `http://127.0.0.1:${address.port}/farm-profiles/enrich`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        latitude: 10.7867,
        longitude: 79.1378,
        observationDate: "2026-07-26"
      })
    }
  );

  assert.equal(response.status, 201);
  const profile = await response.json();
  assert.equal(profile.locationDerived.admin.district.value, "Thanjavur");
});
