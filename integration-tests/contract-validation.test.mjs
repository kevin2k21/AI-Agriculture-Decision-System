import assert from "node:assert/strict";
import test from "node:test";
import {
  createContractValidator,
  findJsonFiles,
  readJson,
  schemaIdForPath
} from "../scripts/lib/contract-validator.mjs";

const registry = readJson("contracts/schema-registry.json");
const fixtures = readJson("mocks/fixture-manifest.json");
const ajv = createContractValidator();

test("the schema registry covers every contract schema", () => {
  const registeredSchemas = [
    registry.canonicalProfile,
    registry.sharedDefinitions,
    registry.serviceError,
    ...Object.values(registry.moduleInputs),
    ...Object.values(registry.moduleOutputs)
  ].sort();

  assert.deepEqual(findJsonFiles("contracts/json-schema"), registeredSchemas);
});

function validateFixture(schemaPath, fixturePath) {
  const validate = ajv.getSchema(schemaIdForPath(schemaPath));
  assert.ok(validate, `Schema was not registered: ${schemaPath}`);
  assert.equal(
    validate(readJson(fixturePath)),
    true,
    `${fixturePath} failed validation:\n${JSON.stringify(validate.errors, null, 2)}`
  );
}

test("the fixture manifest covers every registered module", () => {
  assert.deepEqual(
    Object.keys(fixtures.modules).sort(),
    Object.keys(registry.moduleInputs).sort()
  );
  assert.deepEqual(
    Object.keys(fixtures.modules).sort(),
    Object.keys(registry.moduleOutputs).sort()
  );
});

test("farm profiles satisfy the canonical profile contract", async (t) => {
  for (const fixturePath of fixtures.farmProfiles) {
    await t.test(fixturePath, () => {
      validateFixture(registry.canonicalProfile, fixturePath);
    });
  }
});

test("the shared service error fixture satisfies its contract", () => {
  validateFixture(registry.serviceError, fixtures.serviceError);
});

test("all module request and response fixtures satisfy their contracts", async (t) => {
  for (const [moduleName, fixture] of Object.entries(fixtures.modules)) {
    await t.test(moduleName, () => {
      validateFixture(registry.moduleInputs[moduleName], fixture.input);
      validateFixture(registry.moduleOutputs[moduleName], fixture.output);
    });
  }
});

test("top-level request IDs agree across each request/response pair", () => {
  for (const [moduleName, fixture] of Object.entries(fixtures.modules)) {
    const input = readJson(fixture.input);
    const output = readJson(fixture.output);
    assert.equal(
      output.meta.requestId,
      input.requestId,
      `${moduleName} request IDs do not match`
    );
  }
});

test("the validator rejects an incomplete canonical profile", () => {
  const validate = ajv.getSchema(schemaIdForPath(registry.canonicalProfile));
  assert.ok(validate);
  assert.equal(validate({ location: { latitude: 10, longitude: 79 } }), false);
  assert.ok(validate.errors?.some((error) => error.keyword === "required"));
});

test("yield output allows an unknown total when optional farm area is absent", () => {
  const validate = ajv.getSchema(
    schemaIdForPath(registry.moduleOutputs.yieldPrediction)
  );
  assert.ok(validate);

  const output = structuredClone(
    readJson(fixtures.modules.yieldPrediction.output)
  );
  output.meta.status = "partial";
  output.prediction.totalYieldKg = null;
  output.dataGaps.push({
    field: "optionalFarmerProfile.farmDetails.totalAreaHa",
    reason: "Farm area was not provided.",
    impact: "Total harvest cannot be calculated.",
    recommendedAction: "Provide cultivated area in hectares or acres."
  });

  assert.equal(validate(output), true, JSON.stringify(validate.errors, null, 2));
});
