# Headless CLI Runner and Batch Flat-ODS LibreOffice Conformance Harness

Status: accepted (generated, pending human review)

## Context

The CLI module requires a deterministic, dependency-free command-line runner that enforces input size limits and reports typed FormulaError codes to stderr, as well as a CI conformance suite comparing 20,000 generated typed formulas against LibreOffice headless at 1e-9 relative tolerance.

## Decision

Implement `run(argv, io)` over `Workbook` and `parseFormula` with explicit argument count and length bounds, and batch all 20,000 random typed formulas into a single OpenFormula Flat XML spreadsheet (`.fods`) converted to CSV via `libreoffice --headless --convert-to csv`.

## Consequences

Evaluating 20,000 formulas in LibreOffice headless completes in a single process invocation rather than 20,000 separate startups, while skipping cleanly when LibreOffice is absent in local unit test runs.
