# Explainability Engine PRD

## Status and Ownership

- Module ID: M7 / `EXPLAINABILITY_ENGINE`
- Suggested owner: decision/backend engineer with UX/content reviewer
- Input schema: `contracts/json-schema/module-inputs/explainability-engine-input.schema.json`
- Output schema: `contracts/json-schema/module-outputs/explainability-engine-output.schema.json`
- Fixtures: `mocks/model-inputs/explainability-engine-input.json`, `mocks/model-outputs/explainability-engine-output.json`

## Product Question

Why did the system make this recommendation, what should the farmer do next, how certain is it, and what missing answer would most improve the decision?

## Goals

- Aggregate any available valid module outputs into one truthful recommendation.
- Preserve evidence, assumptions, warnings, data gaps, and contradictions.
- Generate farmer-readable language without inventing agronomic or market facts.
- Support confidence-weight adjustment as an independent, versioned component.
- Produce structured output that frontend can translate/localize.

## Non-Goals

- Independently deciding crop, yield, price, allocation, irrigation, or fertilizer facts.
- Using an LLM's general knowledge as evidence.
- Hiding disagreement to make the answer sound more confident.
- Treating polished wording as model correctness.

## Inputs

- Required: canonical farm profile.
- Optional: any valid combination of crop, yield, market, allocation, irrigation, and fertilizer outputs.

Before aggregation, validate each supplied output and verify crop/request/profile consistency. Stale or mismatched outputs must be excluded with a warning.

## Data/Knowledge Inputs

This module does not require an agricultural training dataset in the MVP. It consumes:

- structured evidence items and source paths;
- module confidence/drivers;
- warnings, assumptions, and data gaps;
- allocation constraints/baseline comparison;
- a versioned message/template catalog in English and Tamil;
- a controlled glossary for crop, market, soil, weather, and unit terms.

Future learned confidence weights require labeled expert/farmer judgments of correctness, usefulness, and trust. They must not be learned from model self-confidence alone.

## Recommended Architecture

### Stage 1: deterministic validation and aggregation

- Validate all module payloads and compatibility.
- Select the final crop/action from authoritative structured outputs and decision policy.
- Rank evidence by decision relevance, importance, source quality, freshness, and module confidence.
- Detect contradictions, for example high price but low demand confidence, or suitable crop but unreliable water.
- Merge duplicate warnings/data gaps.

### Stage 2: confidence aggregation

Use a transparent configurable formula initially:

```text
finalConfidence = weighted module confidence
                * data completeness factor
                * source quality factor
                - contradiction penalty
                - stale-data penalty
```

Do not average modules that are irrelevant to the current recommendation. Log every weight and penalty.

### Stage 3: language rendering

- MVP default: deterministic templates/message keys.
- Optional LLM: receives only structured facts plus approved glossary/templates and returns schema-constrained wording.
- Validate all numeric/date/entity claims against input before returning.
- If LLM validation fails, fall back to deterministic templates.

The language model may improve clarity and localization; it may not introduce new reasons, numbers, remedies, or guarantees.

## Explanation Content Rules

- Lead with the recommendation and immediate next action.
- Give 2-4 strongest reasons, including at least one limitation when material.
- Distinguish observed, measured, farmer-reported, regional, estimated, and forecast data.
- Use ranges and uncertainty language for yield/price.
- Explain baseline comparison for allocation.
- Surface contradictory signals explicitly.
- Ask the smallest number of high-impact questions to improve confidence.
- Avoid technical model names in farmer-facing text unless requested.

## Evaluation Dataset

Build a curated scenario set across:

- Location-only, Smart Profile, and expert-complete profiles.
- High/low confidence and stale/missing data.
- Conflicting module signals.
- Empty or partial upstream combinations.
- Unit/date/market/crop mismatches.
- English and Tamil renderings.

Each scenario should contain expected supported claims, forbidden claims, required warning/contradiction, and expert usefulness/readability score.

## Metrics and Success Criteria

| Metric | MVP target |
| --- | --- |
| Unsupported factual claim rate | 0% on curated scenarios |
| Numeric/entity/date faithfulness | 100% exact match to structured input |
| Required warning retention | 100% for high-severity warnings |
| Contradiction detection recall | >= 95% on curated conflicts |
| Expert usefulness score | >= 4/5 average |
| Language readability/localization approval | Product/agronomy review pass |
| Deterministic fallback availability | 100% |
| Schema validity | 100% |

If an LLM is used, evaluate it against the template baseline; it must not reduce faithfulness or warning retention.

## Output Requirements

- `finalRecommendation`: crop ID/name when applicable, summary, action plan.
- `moduleSummaries`: module confidence and top reasons.
- `contradictorySignals`.
- `questionsToImproveConfidence`.
- Shared confidence/evidence/warnings/assumptions/data gaps.

Every major sentence must map to one or more evidence items/source paths. Store an internal trace map even if the current public schema only exposes summary evidence.

## Error and Partial Behavior

- No upstream output: return partial profile/data-quality explanation and questions, not a fake recommendation.
- Invalid/mismatched upstream payload: omit it, warn, and continue if meaningful outputs remain.
- LLM timeout/failure: deterministic template fallback.
- No trustworthy recommendation: shared `DATA_UNAVAILABLE` error or partial no-recommendation action plan.

## Acceptance Criteria

- Works with every valid subset of optional module outputs.
- Does not name a crop/market absent from inputs.
- Preserves all high-severity warnings.
- Confidence never exceeds the strongest credible evidence without documented aggregation logic.
- Contradictions are visible and affect confidence.
- Questions target missing fields with material decision impact.
- Output is stable under identical input/config for the deterministic path.

## Monitoring

- Template/LLM fallback rate and latency.
- Validation rejection/unsupported-claim rate.
- Warning/contradiction retention.
- Confidence distribution and module-weight versions.
- Farmer comprehension/helpfulness feedback with language/profile segmentation.

## Delivery Plan and Team Deliverables

### Hackathon

- Deterministic evidence ranker, contradiction rules, confidence formula, English templates, optional reviewed Tamil strings.
- Contract-valid aggregation endpoint and scenario suite.
- Optional LLM renderer behind feature flag with strict fallback.

### Pilot

- Human-evaluated localization, claim-verification layer, learned weight experiments using expert labels, explanation A/B testing.

Deliver the evidence/contradiction rule catalog, confidence config, template/glossary catalog, curated evaluation set, claim validator, API, and explainability card.

## References

- [Input/output contracts](../contracts/INPUT-OUTPUT-CONTRACTS.md)
- [Required versus optional fields](../contracts/required-vs-optional-matrix.md)
- [Team integration guide](../TEAM-INTEGRATION-GUIDE.md)
