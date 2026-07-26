import assert from "node:assert/strict";
import test from "node:test";
import {
  createContractValidator,
  schemaIdForPath
} from "../scripts/lib/contract-validator.mjs";
import { FarmProfileEnrichmentService } from "../backend/farm-profile-enrichment/service.mjs";
import { CropRecommendationService } from "../ml-services/crop-recommendation/service.mjs";

const clock = () => new Date("2026-07-26T08:30:00.000Z");
const profileService = new FarmProfileEnrichmentService({ clock });
const recommendationService = new CropRecommendationService({ clock });

test("runs the location-to-ranked-crops vertical slice", async () => {
  const farmProfile = await profileService.createProfile({
    latitude: 10.7867,
    longitude: 79.1378,
    observationDate: "2026-07-26"
  });
  const output = recommendationService.recommend({
    requestId: "req-crop-vertical-001",
    farmProfile
  });

  assert.equal(output.meta.requestId, "req-crop-vertical-001");
  assert.deepEqual(
    output.recommendations.map(({ rank }) => rank),
    [1, 2, 3]
  );
  assert.ok(
    output.recommendations.every(({ cropId }) =>
      farmProfile.supportedCatalog.crops.some(
        (supported) => supported.cropId === cropId
      )
    )
  );
  assert.equal(output.meta.status, "partial");
  assert.ok(
    output.warnings.some(({ code }) => code === "STALE_OPERATIONAL_CLIMATE")
  );
  assert.ok(
    output.warnings.some(({ code }) => code === "AGRONOMY_REVIEW_PENDING")
  );

  const ajv = createContractValidator();
  const validate = ajv.getSchema(
    schemaIdForPath(
      "contracts/json-schema/module-outputs/crop-recommendation-output.schema.json"
    )
  );
  assert.equal(validate(output), true, JSON.stringify(validate.errors, null, 2));
});

test("respects candidate, exclusion, and duration constraints", async () => {
  const farmProfile = await profileService.createProfile({
    latitude: 10.7867,
    longitude: 79.1378,
    observationDate: "2026-07-26",
    optionalFarmerProfile: {
      cropPreferences: {
        excludedCrops: farmerField(["rice"], "STRING_ARRAY"),
        maxCropDurationDays: farmerField(110, "NUMBER", "days")
      }
    }
  });
  const output = recommendationService.recommend({
    requestId: "req-crop-constraints-001",
    farmProfile,
    candidateCropIds: ["rice", "groundnut", "maize", "maize", "unsupported"]
  });

  assert.deepEqual(
    output.recommendations.map(({ cropId }) => cropId),
    ["maize"]
  );
});

test("treats an unsupported crop season as a hard constraint", async () => {
  const farmProfile = await profileService.createProfile({
    latitude: 10.7867,
    longitude: 79.1378,
    observationDate: "2026-03-15"
  });
  const output = recommendationService.recommend({
    requestId: "req-crop-season-001",
    farmProfile
  });

  assert.deepEqual(
    output.recommendations.map(({ cropId }) => cropId),
    ["groundnut"]
  );
});

test("uses total-farm investment and farmer inputs to change ranking scores", async () => {
  const baseProfile = await profileService.createProfile({
    latitude: 10.7867,
    longitude: 79.1378,
    observationDate: "2026-07-26"
  });
  const smartProfile = await profileService.createProfile({
    latitude: 10.7867,
    longitude: 79.1378,
    observationDate: "2026-07-26",
    optionalFarmerProfile: {
      farmDetails: {
        totalAreaHa: farmerField(2, "NUMBER", "ha")
      },
      cropPreferences: {
        willingCrops: farmerField(["groundnut"], "STRING_ARRAY")
      },
      waterResources: {
        waterReliability: farmerField("low", "STRING")
      },
      finance: {
        maxInvestmentInr: farmerField(85000, "NUMBER", "INR")
      }
    }
  });

  const base = recommendationService.recommend({
    requestId: "req-crop-base",
    farmProfile: baseProfile
  });
  const smart = recommendationService.recommend({
    requestId: "req-crop-smart",
    farmProfile: smartProfile
  });
  const smartGroundnut = smart.recommendations.find(
    ({ cropId }) => cropId === "groundnut"
  );
  const baseGroundnut = base.recommendations.find(
    ({ cropId }) => cropId === "groundnut"
  );

  assert.equal(smartGroundnut.investmentBasis, "TOTAL_FARM");
  assert.equal(smartGroundnut.estimatedInvestmentInr.expected, 82000);
  assert.ok(smartGroundnut.totalScore > baseGroundnut.totalScore);
});

function farmerField(value, valueType, unit = null) {
  return {
    valueType,
    value,
    ...(unit ? { unit } : {}),
    sourceType: "FARMER",
    sourceName: "integration-test",
    sourceStatus: "AVAILABLE",
    confidence: 0.9,
    observedAt: null,
    retrievedAt: "2026-07-26T08:30:00Z",
    derivedFrom: [],
    notes: null
  };
}
