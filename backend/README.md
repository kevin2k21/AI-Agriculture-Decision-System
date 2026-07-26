# Backend

Backend orchestration owns:

- canonical farm profile assembly
- compulsory field hydration from datasets
- completeness scoring
- validation against JSON Schema
- explainability input aggregation

Data-enrichment specification: `docs/models/farm-profile-data-enrichment.md`.

## Thin Farm Profile Enrichment MVP

The first implementation is under `backend/farm-profile-enrichment/`. It provides:

- a composable source-adapter pipeline
- versioned Thanjavur boundary, land, climate, agriculture, market, and water extracts
- latitude/longitude and observation-date validation
- Tamil Nadu season derivation
- stable profile IDs
- Soil Health Card precedence over spatial soil estimates
- timeout/failure isolation with contract-valid partial profiles
- module-specific completeness scores and missing-field lists
- `POST /farm-profiles/enrich`

The initial adapters intentionally support only locations within 75 km of
Thanjavur. Pinned source extracts make development deterministic and are not
live-data claims. Each adapter can be replaced independently by a live boundary,
soil, weather, crop-statistics, market, or water connector.

Run the service:

```bash
npm run start:profile-enrichment
```

Example request:

```bash
curl -X POST http://localhost:3000/farm-profiles/enrich \
  -H 'content-type: application/json' \
  -d '{"latitude":10.7867,"longitude":79.1378,"observationDate":"2026-07-26"}'
```
