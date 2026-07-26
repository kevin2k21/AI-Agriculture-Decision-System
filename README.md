# AI Agricultural Decision Support System

This repository is the contract-first foundation for the hackathon MVP.

The current scope does not include model training. It establishes:

- a canonical farm profile shared across all services
- JSON Schema contracts for every model input and output
- TypeScript contract types for backend, frontend, and service teams
- India-first dataset mapping for compulsory vs optional fields
- mock fixtures for integration before real models are ready

## Contract Strategy

- Source of truth: JSON Schema under `contracts/json-schema/`
- Developer ergonomics: TypeScript types under `contracts/types/`
- Integration rule: all modules accept the canonical farm profile and add only the extra context they truly need
- Data policy:
  - location-derived and season-derived sections are always present in the profile
  - farmer-provided sections are optional
  - missing compulsory location-derived values remain present as `null` with provenance and confidence metadata

## Modules

The system has seven contracted decision modules plus one shared Farm Profile and Data Enrichment service. See the [module catalog](docs/models/MODULE-CATALOG.md) for ownership, dependencies, datasets, and implementation recommendations.

- Crop Recommendation
- Yield Prediction
- Market Intelligence
- Allocation Engine
- Irrigation Advisory
- Fertilizer Advisory
- Explainability Engine
- Shared platform service: Farm Profile and Data Enrichment

## Repository Layout

- `app/`: Next.js App Router frontend
- `contracts/json-schema/`: machine-readable contracts
- `contracts/types/`: TypeScript interfaces and shared types
- `docs/datasets/`: dataset strategy and source mapping
- `docs/contracts/`: required vs optional rules
- `docs/models/`: per-module PRDs
- `mocks/`: sample farm profiles and model request/response payloads
- `ml-services/`: landing zones for model teams
- `decision-services/`: landing zones for orchestration and explainability

## Current Assumptions

- Geography: India-ready structure with Tamil Nadu-first fixtures
- Season derivation: backend derives the current season from date plus location
- Market optimization: contract supports advanced allocation, even if MVP starts with simpler scoring
- Irrigation and fertilizer: included as contract-only modules for now

## Quick Validation

Install dependencies and start the Next.js development server:

```bash
npm install
npm run dev
```

Install dependencies and run the complete contract suite after editing schemas, types, or fixtures:

```bash
npm install
npm run validate
```

Regenerate complete model request fixtures after changing the canonical smart profile or mock upstream outputs:

```bash
npm run fixtures:generate
```

## Team Start Here

- [Team integration guide](docs/TEAM-INTEGRATION-GUIDE.md)
- [Input and output contracts](docs/contracts/INPUT-OUTPUT-CONTRACTS.md)
- [Dataset catalog and ingestion plan](docs/datasets/DATASET-CATALOG.md)
- [Module catalog and comprehensive PRDs](docs/models/MODULE-CATALOG.md)
