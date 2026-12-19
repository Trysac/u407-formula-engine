# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html). Entries are derived from Conventional Commits.

## [Unreleased]

### Added

- Fixture table now checked at relative tolerance 1e-9, covers every registered function (adds TRUE and FALSE), and NOW and TODAY accept an injected clock via `setClock`.
- Added headless CLI formula runner (`run`) and 20,000-formula LibreOffice headless conformance test suite.
- Implement Workbook orchestrating cell storage, incremental recalculation, cycle isolation, and JSON serialization.
- Add DependencyGraph for formula cell DAG tracking, cycle detection, and incremental evaluation ordering.
- Implement core spreadsheet built-in function library across Math, Logic, Text, Lookup, Date, and Finance categories
- feat(parser): implement A1/sheet reference parsing, formula AST parser with depth/length limits, and FormulaError
- Initial project structure from the factory utility template.
