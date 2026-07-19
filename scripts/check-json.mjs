import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const root = resolve(process.cwd());
const targets = [
  "contracts/json-schema",
  "mocks"
];

function walk(dir) {
  const entries = readdirSync(dir);
  const files = [];

  for (const entry of entries) {
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);

    if (stats.isDirectory()) {
      files.push(...walk(fullPath));
      continue;
    }

    if (fullPath.endsWith(".json")) {
      files.push(fullPath);
    }
  }

  return files;
}

const files = targets.flatMap((target) => walk(join(root, target)));
let parsedCount = 0;

for (const file of files) {
  JSON.parse(readFileSync(file, "utf8"));
  parsedCount += 1;
}

console.log(`Parsed ${parsedCount} JSON files successfully.`);
