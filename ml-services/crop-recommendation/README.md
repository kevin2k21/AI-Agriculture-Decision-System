# Crop Recommendation Service

The first implementation is a deterministic, versioned weighted-rule baseline.
It consumes the canonical farm profile, filters unsupported or constrained
crops, and ranks the remaining catalog using agronomic compatibility, regional
performance, water compatibility, affordability, market availability, and
explicit farmer preference.

The baseline returns contract-valid confidence, evidence, warnings, assumptions,
and data gaps. Pinned operational weather causes a partial response and a
high-severity warning.

The initial thresholds are explicitly marked
`PENDING_AGRONOMIST_REVIEW`. They are suitable for integration development, not
farmer-facing production decisions. Every response carries this warning until a
qualified Tamil Nadu agronomist approves a versioned rule set.

- `crop-rules.mjs`: Tamil Nadu MVP crop requirements and scoring configuration
- `service.mjs`: filtering, scoring, ranking, evidence, and contract validation

Implementation PRD: `docs/models/crop-recommendation.md`.
