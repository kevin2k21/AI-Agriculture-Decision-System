# Allocation Engine PRD

## Status and Ownership

- Module ID: M4 / `ALLOCATION_ENGINE`
- Suggested owner: decision/optimization engineer with backend engineer
- Input schema: `contracts/json-schema/module-inputs/allocation-engine-input.schema.json`
- Output schema: `contracts/json-schema/module-outputs/allocation-engine-output.schema.json`
- Fixtures: `mocks/model-inputs/allocation-engine-input.json`, `mocks/model-outputs/allocation-engine-output.json`

## Product Question

Given predicted harvest quantity, market forecasts, household reserve, and available logistics, how should produce be distributed across supported markets and dates to maximize realistic risk-adjusted net value?

## Recommended Technology

This is an operations-research module, not a trained ML model.

- MVP: deterministic rules plus linear/mixed-integer programming using OR-Tools.
- Use LP when quantities can be continuous and trips are approximated.
- Use MILP/CP-SAT when trips, market visits, or yes/no decisions must be integral.
- Do not use reinforcement learning.

## Goals

- Produce a feasible quantity-by-market-by-date plan.
- Include transport/storage costs and reserve constraints when known.
- Penalize uncertain forecasts instead of treating expected values as guaranteed.
- Compare every solution with a transparent nearest-market baseline.
- Explain active constraints and why splitting helps or does not help.

## Non-Goals

- Predicting price, demand, yield, or transport costs.
- Inventing market capacity, storage, fees, or logistics.
- Route optimization across road networks in the hackathon.
- Guaranteeing realized revenue.

## Inputs

### Required by contract

- Canonical farm profile.
- Selected crop.
- Valid Yield Prediction output.
- Valid Market Intelligence output.

### Optional/current

- `householdReserveKg`.
- Farmer logistics/storage within `optionalFarmerProfile`.

### Required for a high-confidence production plan

- Predicted available quantity range.
- Market/date forecast price range and confidence.
- Market demand/capacity where defensible.
- Transport capacity, cost per trip, trips/day.
- Storage capacity, duration, cost and estimated spoilage.
- Market fees/commissions and crop shelf-life.
- Harvest date/window and farmer selling preferences/contracts.

Fields not present in the current schema should be added through a versioned contract change before the optimizer depends on them.

## Data Sources

The engine consumes normalized outputs rather than training datasets.

| Input source | Data used |
| --- | --- |
| Yield module | Lower/expected/upper total harvest and confidence |
| Market module | Price ranges, distance, arrivals/demand proxy, freshness, recommended dates and confidence |
| Canonical profile | Market catalog, road/storage context, farmer transport/storage, reserve |
| Internal crop reference | Shelf life, spoilage curve, grade loss assumptions |
| Farmer/partner config | Fees, commission, contracts, trip costs/capacity, buyer capacity |

Every assumed cost or capacity must be visible in `assumptions` and configurable outside solver code.

## Mathematical Formulation

### Decision variables

- `q[m,d] >= 0`: kilograms sold at market `m` on date `d`.
- `trip[m,d]` integer: transport trips, when modeled.
- `visit[m,d]` binary: whether the market/date is used, when fixed costs apply.
- `stored[d] >= 0`: inventory retained after date `d`.

### Objective

```text
maximize sum(q * riskAdjustedPrice)
       - transportCost
       - storageCost
       - marketFees
       - commission
       - expectedSpoilageLoss
       - uncertaintyPenalty
```

Use a conservative price such as expected minus configurable risk aversion times interval width. Do not optimize only on the upper forecast.

### Constraints

- Total allocated + household reserve <= available quantity.
- Market/date quantity <= documented demand/capacity; if unknown, use configurable soft cap with warning or omit hard cap.
- Quantity <= trips x transport capacity.
- Trips/day <= farmer availability.
- Stored inventory <= storage capacity.
- Storage duration <= crop shelf life.
- Sale date >= expected harvest date.
- Contracted buyer minimum/maximum must be respected when present.
- All quantities/costs non-negative and internally unit-consistent.

### Uncertainty scenarios

At minimum, evaluate low/expected/high yield and lower/expected price scenarios. Report whether the plan remains feasible and how net revenue changes. A later robust/stochastic formulation may optimize across scenarios directly.

## Baselines

1. Sell all available quantity at the nearest supported market on the first feasible day.
2. Sell all at the market with the highest expected gross price.
3. No-split plan using the best expected net revenue after transport.

The optimized plan must not be presented as beneficial unless it beats the official baseline after all included costs.

## Solver Behavior

- Validate upstream schemas before solving.
- Generate candidate market/date grid only inside supported forecast horizon.
- Scale money and quantities carefully to avoid numerical issues.
- Set a short solve timeout; the hackathon problem should solve in under one second.
- On timeout, return the best feasible solution with `partial` status and warning.
- On infeasibility, identify conflicting constraints and return a shared error or a safe baseline, never an invalid allocation.
- Verify solver output independently after solution extraction.

## Evaluation and Success Criteria

| Metric | MVP target |
| --- | --- |
| Quantity conservation violation | 0 kg beyond tolerance |
| Constraint violation rate | 0% across unit/property tests |
| Feasible-plan rate on valid fixtures | 100% |
| Net revenue vs nearest-market baseline | Never lower unless constraints require it and warning explains why |
| Determinism | Same inputs/config produce same plan |
| Solve latency | p95 < 1 second for 10 markets x 14 days |
| Schema pass rate | 100% |

Also run sensitivity tests for +/-20% price, yield, transport cost, capacity, and spoilage. Large plan changes must be exposed as uncertainty.

## Output Requirements

- Crop and available/allocated quantities.
- `allocationPlan[]` by date/market with quantity, price, transport/storage costs, net revenue, and rationale.
- `baselineComparison` with baseline and optimized revenue/improvement.
- Shared confidence, evidence, warnings, assumptions, and data gaps.

Confidence is derived from upstream confidence, cost/capacity completeness, solver feasibility, and sensitivity stability. It is not the solver's optimality status alone.

## Explainability Requirements

Evidence must identify:

- binding constraints such as transport or demand cap;
- price-distance tradeoff;
- reason for each market/date split;
- baseline difference;
- effect of low-confidence forecasts;
- quantities intentionally reserved or left unallocated.

## Acceptance Criteria

- Allocated quantity never exceeds expected available quantity minus reserve.
- All market/date rows exist in upstream market options.
- No sale precedes harvest.
- Costs and revenues recompute exactly from documented formulas.
- Baseline comparison is always present on normal output.
- Missing logistics produce a lower-confidence, assumption-heavy plan.
- Infeasible inputs return no fabricated allocation.
- Unit, property-based, and scenario tests cover every constraint.

## Monitoring

- Solver status, latency, objective, and optimality gap.
- Baseline improvement distribution.
- Constraint binding frequency.
- Fallback/infeasible/timeout rates.
- Sensitivity and confidence distribution.
- Realized revenue comparison only after consented outcome collection.

## Delivery Plan

### Hackathon

- Simple date/market LP with quantity, expected price, transport cost, optional capacity/reserve.
- Nearest-market baseline and deterministic rationale.
- Scenario calculation outside the solver.

### Pilot

- Integer trips, storage inventory, spoilage curves, contracts, market fees, robust scenarios, route integration.

## Team Deliverables

- Versioned mathematical formulation and config.
- Baseline implementation.
- OR-Tools model and independent solution validator.
- Scenario/property test suite.
- Contract-valid service endpoint.
- Decision log exposing objective components and binding constraints.

## References

- [OR-Tools introduction](https://developers.google.com/optimization/introduction)
- [OR-Tools linear optimization guidance](https://developers.google.com/optimization/lp/lp_advanced)
- [Input/output contracts](../contracts/INPUT-OUTPUT-CONTRACTS.md)
