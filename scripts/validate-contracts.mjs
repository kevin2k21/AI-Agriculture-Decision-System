import {
  assertValid,
  createContractValidator,
  readJson,
  schemaIdForPath
} from "./lib/contract-validator.mjs";

const registry = readJson("contracts/schema-registry.json");
const fixtureManifest = readJson("mocks/fixture-manifest.json");
const ajv = createContractValidator();

const registrySchemaPaths = [
  registry.canonicalProfile,
  registry.sharedDefinitions,
  registry.serviceError,
  ...Object.values(registry.moduleInputs),
  ...Object.values(registry.moduleOutputs)
];

for (const schemaPath of registrySchemaPaths) {
  const schemaId = schemaIdForPath(schemaPath);
  if (!ajv.getSchema(schemaId)) {
    throw new Error(`Registry schema was not compiled: ${schemaPath}`);
  }
}

for (const profilePath of fixtureManifest.farmProfiles) {
  assertValid(ajv, registry.canonicalProfile, profilePath);
}

assertValid(ajv, registry.serviceError, fixtureManifest.serviceError);

for (const [moduleName, fixture] of Object.entries(fixtureManifest.modules)) {
  const inputSchemaPath = registry.moduleInputs[moduleName];
  const outputSchemaPath = registry.moduleOutputs[moduleName];

  if (!inputSchemaPath || !outputSchemaPath) {
    throw new Error(`Fixture module is missing from schema registry: ${moduleName}`);
  }

  assertValid(ajv, inputSchemaPath, fixture.input);
  assertValid(ajv, outputSchemaPath, fixture.output);
}

console.log(
  `Compiled ${registrySchemaPaths.length} registered schemas and validated ` +
    `${fixtureManifest.farmProfiles.length} farm profiles, 1 service error, plus ` +
    `${Object.keys(fixtureManifest.modules).length * 2} module fixtures.`
);
