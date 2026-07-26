import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import {
  FarmProfileEnrichmentService,
  InvalidProfileRequestError,
  UnsupportedLocationError
} from "./service.mjs";

export function createFarmProfileServer({
  service = new FarmProfileEnrichmentService()
} = {}) {
  return createServer(async (request, response) => {
    if (request.method !== "POST" || request.url !== "/farm-profiles/enrich") {
      sendJson(response, 404, {
        error: "NOT_FOUND",
        message: "Use POST /farm-profiles/enrich."
      });
      return;
    }

    try {
      const body = await readJsonBody(request);
      const profile = await service.createProfile(body);
      sendJson(response, 201, profile);
    } catch (error) {
      if (error instanceof InvalidProfileRequestError || error instanceof SyntaxError) {
        sendJson(response, 400, {
          error: "VALIDATION",
          message: error.message
        });
        return;
      }

      if (error instanceof UnsupportedLocationError) {
        sendJson(response, 422, {
          error: "DATA_UNAVAILABLE",
          message: error.message
        });
        return;
      }

      sendJson(response, 500, {
        error: "INTERNAL",
        message: "Profile enrichment failed."
      });
    }
  });
}

async function readJsonBody(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > 256_000) {
      throw new InvalidProfileRequestError("Request body exceeds 256 KB.");
    }
    chunks.push(chunk);
  }

  if (chunks.length === 0) {
    throw new InvalidProfileRequestError("Request body is required.");
  }

  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { "content-type": "application/json" });
  response.end(JSON.stringify(payload));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 3000);
  const server = createFarmProfileServer();
  server.listen(port, () => {
    console.log(`Farm profile enrichment listening on http://localhost:${port}`);
  });
}
