# Integration Tests

The contract harness currently verifies:

- every registered JSON Schema compiles and all `$ref` targets resolve
- every contract schema is listed in the schema registry
- the fixture manifest covers all seven modules
- both canonical farm profile fixtures validate
- all request and response fixtures validate
- request/response correlation IDs match
- invalid canonical profiles are rejected
- the TypeScript contracts compile

Run it from the repository root:

```bash
npm run validate
```

Backward-compatibility comparison between released schema versions is a future addition; semantic versioning rules are defined in `docs/TEAM-INTEGRATION-GUIDE.md`.
