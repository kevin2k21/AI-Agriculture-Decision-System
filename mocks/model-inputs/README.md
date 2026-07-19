# Model Input Fixtures

This directory contains complete executable requests for all seven modules. They are generated from `mocks/farm-profiles/smart-profile.json` and the upstream output fixtures.

Regenerate them with:

```bash
npm run fixtures:generate
```

Validate them with:

```bash
npm run validate
```

Do not hand-edit generated request files. Update the smart profile, output fixtures, or `scripts/generate-request-fixtures.mjs`, then regenerate so cross-module examples stay synchronized.
