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

- a replaceable district adapter boundary
- a pinned Thanjavur snapshot for deterministic development
- latitude/longitude and observation-date validation
- Tamil Nadu season derivation
- stable profile IDs
- Soil Health Card precedence over spatial soil estimates
- module-specific completeness scores and missing-field lists
- `POST /farm-profiles/enrich`

The snapshot adapter intentionally supports only locations within 75 km of
Thanjavur. It is a development baseline, not a live-data claim. Replace it with
boundary, soil, weather, crop-statistics, and market adapters as those datasets
are integrated.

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
