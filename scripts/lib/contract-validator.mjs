import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

export const projectRoot = resolve(import.meta.dirname, "../..");

export function readJson(projectRelativePath) {
  return JSON.parse(
    readFileSync(join(projectRoot, projectRelativePath), "utf8")
  );
}

export function findJsonFiles(projectRelativeDirectory) {
  const directory = join(projectRoot, projectRelativeDirectory);
  const files = [];

  function walk(currentDirectory) {
    for (const entry of readdirSync(currentDirectory)) {
      const fullPath = join(currentDirectory, entry);
      const stats = statSync(fullPath);

      if (stats.isDirectory()) {
        walk(fullPath);
      } else if (fullPath.endsWith(".json")) {
        files.push(relative(projectRoot, fullPath));
      }
    }
  }

  walk(directory);
  return files.sort();
}

export function createContractValidator() {
  const ajv = new Ajv2020({
    allErrors: true,
    allowUnionTypes: true,
    strict: true
  });
  addFormats(ajv);

  for (const schemaPath of findJsonFiles("contracts/json-schema")) {
    ajv.addSchema(readJson(schemaPath));
  }

  return ajv;
}

export function schemaIdForPath(schemaPath) {
  const schema = readJson(schemaPath);

  if (!schema.$id) {
    throw new Error(`Schema ${schemaPath} does not define $id.`);
  }

  return schema.$id;
}

export function formatValidationErrors(errors = []) {
  return errors
    .map((error) => {
      const location = error.instancePath || "/";
      return `${location} ${error.message ?? "is invalid"}`;
    })
    .join("\n");
}

export function assertValid(ajv, schemaPath, dataPath) {
  const schemaId = schemaIdForPath(schemaPath);
  const validate = ajv.getSchema(schemaId);

  if (!validate) {
    throw new Error(`Schema ${schemaId} was not registered.`);
  }

  const data = readJson(dataPath);
  if (!validate(data)) {
    throw new Error(
      `${dataPath} failed ${schemaPath}:\n${formatValidationErrors(validate.errors)}`
    );
  }
}
