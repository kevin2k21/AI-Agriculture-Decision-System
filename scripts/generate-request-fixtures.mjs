import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const inputDirectory = join(root, "mocks/model-inputs");

function readJson(path) {
  return JSON.parse(readFileSync(join(root, path), "utf8"));
}

function writeFixture(fileName, payload) {
  writeFileSync(
    join(inputDirectory, fileName),
    `${JSON.stringify(payload, null, 2)}\n`
  );
}

const farmProfile = readJson("mocks/farm-profiles/smart-profile.json");
const selectedCrop = {
  cropId: "groundnut",
  cropName: "Groundnut"
};

const outputs = {
  cropRecommendation: readJson(
    "mocks/model-outputs/crop-recommendation-output.json"
  ),
  yieldPrediction: readJson(
    "mocks/model-outputs/yield-prediction-output.json"
  ),
  marketIntelligence: readJson(
    "mocks/model-outputs/market-intelligence-output.json"
  ),
  allocationEngine: readJson(
    "mocks/model-outputs/allocation-engine-output.json"
  ),
  irrigationAdvisory: readJson(
    "mocks/model-outputs/irrigation-advisory-output.json"
  ),
  fertilizerAdvisory: readJson(
    "mocks/model-outputs/fertilizer-advisory-output.json"
  )
};

mkdirSync(inputDirectory, { recursive: true });

writeFixture("crop-recommendation-input.json", {
  requestId: "req-crop-001",
  farmProfile,
  candidateCropIds: ["groundnut", "maize", "rice"]
});

writeFixture("yield-prediction-input.json", {
  requestId: "req-yield-001",
  farmProfile,
  selectedCrop
});

writeFixture("market-intelligence-input.json", {
  requestId: "req-market-001",
  farmProfile,
  selectedCrop,
  expectedHarvestDate: "2026-11-18",
  predictedYieldKg: 7050
});

writeFixture("allocation-engine-input.json", {
  requestId: "req-allocation-001",
  farmProfile,
  selectedCrop,
  yieldPrediction: outputs.yieldPrediction,
  marketIntelligence: outputs.marketIntelligence,
  householdReserveKg: 0
});

writeFixture("irrigation-advisory-input.json", {
  requestId: "req-irrigation-001",
  farmProfile,
  selectedCrop,
  cropStage: "pre_sowing"
});

writeFixture("fertilizer-advisory-input.json", {
  requestId: "req-fertilizer-001",
  farmProfile,
  selectedCrop,
  cropStage: "pre_sowing",
  targetYieldKgHa: 2350
});

writeFixture("explainability-engine-input.json", {
  requestId: "req-explain-001",
  farmProfile,
  ...outputs
});

console.log("Generated 7 complete module request fixtures.");
