# Team Integration Guide

This is the starting point for frontend, backend, model, decision-engine, and explainability work. The repository is contract-first: teams can implement services independently as long as every request and response validates against the registered JSON Schema.

## Source of Truth

Use artifacts in this order:

1. `contracts/json-schema/` defines the wire format and is authoritative.
2. `contracts/schema-registry.json` maps service names to contract files.
3. `contracts/types/` provides TypeScript developer types.
4. `mocks/fixture-manifest.json` maps each contract to a complete working example.
5. `docs/models/` defines model behavior and success criteria.

If a TypeScript type, fixture, or document disagrees with JSON Schema, JSON Schema wins and the other artifact must be corrected in the same pull request.

## End-to-End Flow

```text
latitude + longitude + current date
                |
                v
        Canonical Farm Profile
                |
       +--------+---------+------------------+
       |                  |                  |
       v                  v                  v
Crop Recommendation  Yield Prediction  Growth Advisories
       |                  |             (irrigation/fertilizer)
       +--------+---------+
                v
      Market Intelligence
                |
                v
       Allocation Engine
                |
                v
     Explainability Engine
                |
                v
 Farmer-facing recommendation and action plan
```

The backend profile-enrichment service owns creation of the canonical farm profile. Model services must not independently rename, reinterpret, or recollect profile fields.

## Team Responsibilities

| Team | Owns | Must consume | Must produce |
| --- | --- | --- | --- |
| Frontend | Location capture, optional farmer questions, recommendation display | JSON Schema-derived form rules and explainability output | Latitude/longitude and farmer-entered values without invented defaults |
| Backend/profile enrichment | Source adapters, normalization, provenance, completeness | GPS, date, external datasets, optional farmer input | Valid `CanonicalFarmProfile` |
| Model teams | Feature preparation and model/rule implementation | Their registered input contract | Their registered output contract or shared service error |
| Allocation team | Quantity/market optimization | Yield and market outputs plus farm logistics | Allocation plan with baseline comparison |
| Explainability team | Cross-module synthesis | Any available valid module outputs | Farmer-readable summary, reasons, contradictions, questions |
| QA/integration | Contract and compatibility checks | Registry and fixture manifest | Passing `npm run validate` in CI |

## Local Workflow

Install once:

```bash
npm install
```

Regenerate full request examples after changing a farm profile or mock output:

```bash
npm run fixtures:generate
```

Run every contract check:

```bash
npm run validate
```

The complete validation command checks JSON syntax, compiles every schema and `$ref`, validates all fixtures, compiles TypeScript, checks module coverage, checks request/response IDs, and proves that malformed input is rejected.

## Integration Rules

- Every service reads `requestId` from its request and returns the same value in `meta.requestId`.
- All dates use ISO 8601. Calendar dates use `YYYY-MM-DD`; timestamps include a timezone, normally UTC.
- Contract units are part of field names where practical (`KgHa`, `Mm`, `InrPerKg`). A `FieldValue` must also set `unit` when the unit is not obvious.
- Confidence scores are decimal values from `0` to `1`, not percentages.
- Unknown location-derived values remain present with `value: null`, `sourceStatus: "UNAVAILABLE"`, and provenance. Do not omit compulsory location-derived fields.
- Farmer-supplied groups may be absent. Do not convert a missing farmer answer to zero, `false`, or an empty list unless the farmer explicitly gave that answer.
- Model outputs must include `confidence`, `evidence`, `warnings`, `assumptions`, and `dataGaps`, even when the arrays are empty.
- A usable but degraded prediction returns `meta.status: "partial"` and explains the degradation in `warnings` and `dataGaps`.
- A request that cannot produce a meaningful result returns the shared service error contract. It must not return fabricated prediction fields.
- Services must reject unknown top-level properties because all contracts use `additionalProperties: false`.

## Change Management

The current schema version is `1.0.0`. Use semantic versioning:

- Patch: documentation, corrected examples, or validation changes that do not alter accepted payloads.
- Minor: backward-compatible optional fields or new enum-free capabilities.
- Major: removed/renamed fields, new required fields, changed units, narrowed enums, or changed meaning.

Any contract change must update the schema, TypeScript type, fixtures, relevant model PRD, and central input/output documentation together. CI should run `npm run validate` before merging.

## Recommended Build Order

1. Implement canonical profile enrichment and validate the two farm profile fixtures.
2. Implement crop recommendation against the location-only profile first.
3. Add yield prediction and market intelligence using the selected crop.
4. Connect allocation after yield and market output shapes are stable.
5. Implement irrigation and fertilizer advisories with honest partial responses when farm inputs are absent.
6. Connect explainability last so it can consume all upstream evidence consistently.

## Related Documentation

- [Input and output contracts](contracts/INPUT-OUTPUT-CONTRACTS.md)
- [Required versus optional fields](contracts/required-vs-optional-matrix.md)
- [Dataset catalog](datasets/DATASET-CATALOG.md)
- [Dataset-to-schema mapping](datasets/dataset-to-schema-mapping.md)
- [Per-module PRDs](models/)
