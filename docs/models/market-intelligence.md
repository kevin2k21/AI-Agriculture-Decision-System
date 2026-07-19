# Market Intelligence Module PRD

## Status and Ownership

- Module ID: M3 / `MARKET_INTELLIGENCE`
- Suggested owner: time-series ML/data engineer
- Input schema: `contracts/json-schema/module-inputs/market-intelligence-input.schema.json`
- Output schema: `contracts/json-schema/module-outputs/market-intelligence-output.schema.json`
- Fixtures: `mocks/model-inputs/market-intelligence-input.json`, `mocks/model-outputs/market-intelligence-output.json`

## Product Questions

- What are the latest reliable prices and arrivals for the selected crop at nearby supported markets?
- What price range is plausible around the expected harvest date?
- Which markets look commercially attractive before transport/storage optimization?

## Boundary With Allocation

This module describes or forecasts price, arrivals, demand proxies, freshness, and market conditions. It does not decide final quantities, markets, or dates. The Allocation Engine makes that decision using yield, logistics, cost, and constraints.

## Goals

- Normalize commodity/variety/grade prices to INR/kg.
- Compare supported markets within practical distance.
- Forecast lower/expected/upper price for the 7-14 day window.
- Preserve the difference between observed arrivals and estimated demand.
- Expose freshness, data gaps, and forecast confidence.

## Non-Goals

- Claiming public arrivals are true buyer demand.
- High-frequency trading or speculative price guarantees.
- Final route/quantity optimization.
- Forecasting markets/crops with insufficient normalized history without a clear fallback.

## Inputs

### Required

- Canonical farm profile with coordinates and nearby supported markets.
- Selected crop ID/name.

### Optional

- Expected harvest date.
- Predicted total yield.
- Farmer logistics/storage and crop grade/variety when represented in the profile or a later contract version.

If expected harvest date is absent, derive a documented window from season context and mark it as an assumption.

## Dataset Plan

| Source | Raw fields to extract | Normalized use |
| --- | --- | --- |
| AGMARKNET via data.gov.in | State, district, market, commodity, variety, grade, arrival date, min/max/modal price, price unit, arrivals and unit when present | Primary daily price and arrivals history |
| eNAM dashboards | Commodity-market observations and available demand/supply indicators | Cross-check/enrichment; retain source semantics |
| Geospatial market/road source | Market coordinates, farm-market road distance/time | Nearby-market filtering and output distance |
| Internal aliases/catalog | Commodity/variety aliases, market aliases, stable IDs, supported coverage | Entity normalization and joins |
| Optional partner/buyer data | Bid, demand, capacity, grade, fees, transaction time | Higher-confidence demand/capacity after agreement |
| Calendar/context | Weekday, month, festival/holiday, harvest season | Time-series features when source is versioned |

AGMARKNET's min/max/modal wholesale values are observations, not guaranteed farmer sale prices. Retain raw unit and grade/variety and never join different varieties without an explicit aggregation rule.

## Data Quality and Normalization

- Convert rupees/quintal to INR/kg by dividing by 100; keep raw values/units.
- Map market and commodity strings to stable IDs with reviewed alias tables.
- Deduplicate by provider record key and ingestion version.
- Handle corrected records using source observation/retrieval timestamps.
- Flag impossible ordering (`min > modal`, `modal > max`), zero/negative price, and extreme day-over-day jumps for review.
- Do not forward-fill indefinitely; after the crop/market freshness limit, return stale warning or no forecast.
- Keep crop variety/grade as features or filter; do not erase them before analysis.

## Training Table

Recommended grain: one row per `marketId x cropId x variety/grade group x observationDate`.

Target:

- Primary: normalized modal price in INR/kg.
- Quantiles: future modal price at each forecast horizon or direct multi-horizon target.
- Separate observed arrivals series; demand proxy must have a different field/model/version.

Required history depends on frequency and missingness. Prefer at least two complete seasonal cycles per crop-market; if unavailable, use the baseline and wider intervals.

## Recommended Forecasting Approach

### Required baselines

1. Last valid observed price.
2. Seasonal naive price from the same weekday/week-of-year in the prior season/year.
3. Rolling median over the last 7/14 valid market days.

### MVP candidate

- Global LightGBM/CatBoost lag-feature model shared across supported markets for each crop, or a crop-aware global model if data volume is small.
- Features: price/arrival lags, rolling statistics, market/crop IDs, calendar, seasonal position, nearby-market price spreads, freshness and missingness.
- Direct quantile models for lower/median/upper forecast, or conformal intervals on a point forecast.
- SARIMAX/ETS may be used as an interpretable per-series benchmark, not automatically the production choice.

Avoid LSTM/Transformers for the hackathon. Sparse, irregular mandi series and a small market catalog favor strong baselines and gradient-boosted lag models.

### Demand/market-capacity approach

- MVP: label `estimatedDemandKg` as nullable or a documented heuristic using arrivals, recent absorption, partner signals, and historical turnover.
- Never rename arrivals as demand.
- Train a separate demand/capacity model only after actual transactions, bids, unfulfilled demand, or buyer capacity labels exist.

## Feature Engineering

- Lags: 1, 2, 3, 7, 14, 28 valid market observations.
- Rolling median/min/max/MAD and volatility.
- Arrival lags and price-arrival interaction.
- Weekday, month, week-of-year, crop harvest-season position.
- Market-level median and nearby-market spread.
- Days since last observation and source freshness.
- Variety/grade and reporting continuity indicators.
- Forecast horizon as a feature for a direct multi-horizon model.

All lag/rolling values must use only observations available before the prediction cutoff.

## Validation Design

- Use rolling-origin backtesting with multiple forecast origins.
- Keep the latest complete period as final test.
- Evaluate each forecast horizon separately.
- Report by crop, market, variety group, season, and data-density bucket.
- Include a cold/sparse-market test where the model falls back to regional/crop baseline.
- Fit alias maps, imputers and encoders without future data leakage.

## Metrics and Success Criteria

| Metric | Purpose | MVP target |
| --- | --- | --- |
| MAE in INR/kg | Farmer-readable price error | Beat best naive baseline by >= 10% overall or retain baseline |
| sMAPE | Relative performance | Lower than best baseline per supported crop |
| Directional accuracy | Rising/falling usefulness | >= 60% where movement exceeds a practical threshold |
| 80% interval coverage | Confidence validity | 0.75-0.90 |
| Freshness violation rate | Safety | 0% silent stale observations |
| Unit/entity normalization tests | Data integrity | 100% curated cases |
| Arrivals-as-demand violations | Semantic integrity | 0 |

The best baseline may remain production for sparse markets. A more complex model is not a deliverable unless it improves rolling backtests.

## Output Requirements

For each `marketForecasts[]` item return stable market ID/name/district, distance, current price, forecast range, nullable arrivals/demand, freshness, confidence, and recommended sell date. The shared envelope supplies cross-market evidence, warnings, assumptions, and data gaps.

Recommended sell date is a market signal only. It must stay within the modeled horizon and cannot precede expected harvest.

## Confidence Policy

Confidence decreases with stale observations, sparse history, unresolved variety/grade mapping, extreme extrapolation, long forecast horizon, demand proxies, source outages, and disagreement among baseline/candidate models.

If no market has fresh enough data, return `partial` with empty/limited forecasts and data gaps, or `DATA_UNAVAILABLE` when no meaningful comparison exists.

## Acceptance Criteria

- Every output price is INR/kg and traceable to raw units.
- Every market exists in the supported catalog.
- Current price is observed; forecast price is clearly a range.
- `estimatedDemandKg` remains null unless a documented estimator produced it.
- Freshness uses observation time, not merely ingestion time.
- Forecast date/window respects harvest timing.
- Backtest report compares all required baselines.
- Request/response fixtures and shared error fixture validate.

## Monitoring

- Source freshness and missing market days.
- Unknown commodity/market/variety aliases.
- Price outliers and corrections.
- Forecast MAE/coverage after actual dates arrive.
- Prediction distribution and fallback rate by market/crop.
- Demand-proxy usage and confidence penalty.

## Delivery Plan

### Hackathon

- Clean history for 3-5 crops and 5-10 markets.
- Current-price comparison and freshness.
- Naive/rolling baseline plus optional boosted lag model.
- Quantile/historical forecast ranges.
- Nullable heuristic demand field with warning.

### Pilot

- Better road costs, grade/variety modeling, partner transactions/demand, event calendars, automated retraining.

## Team Deliverables

- Raw-to-normalized AGMARKNET pipeline and alias tables.
- Market/crop coverage and missingness report.
- Rolling-backtest framework and baseline comparison.
- Forecast artifact, feature manifest, and model card.
- Inference API and contract tests.
- Source freshness dashboard specification.

## References

- [AGMARKNET daily mandi prices](https://www.data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi)
- [eNAM Agmarknet dashboard](https://enam.gov.in/web/dashboard/agmarknet)
- [Dataset catalog](../datasets/DATASET-CATALOG.md)
