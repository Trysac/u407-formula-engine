# Testing

## Tools

- [Vitest](https://vitest.dev/) for unit and integration tests.
- Conformance testing against LibreOffice headless mode.

## Coverage

- Unit tests cover parsing logic, dependency graph operations, and individual spreadsheet function implementations.
- CLI tests verify argument parsing and I/O error handling.

## Conformance

- `test/conformance/libreoffice.conformance.test.ts` runs 20,000 random formulas to ensure mathematical parity with LibreOffice (tolerance 1e-9).
