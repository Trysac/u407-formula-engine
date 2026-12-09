# Architecture

## Overview

`@trysac/formula-engine` is a dependency-free TypeScript library for headless spreadsheet calculations. It handles formula parsing, dependency tracking via DAGs, and cell value storage.

## Modules

| Module | Responsibility |
|---|---|
| `src/cli/` | Headless CLI runner for formula evaluation. |
| `src/parser/` | Formula lexing and AST generation. |
| `src/graph/` | DAG implementation for dependency management and cycle detection. |
| `src/functions/` | Implementation of spreadsheet functions (Math, Finance, Date, etc.). |
| `src/workbook/` | Orchestration of cells, dependencies, and formula resolution. |

## Boundaries

- No runtime dependencies. All logic is pure or context-injected.
- Errors are strongly typed (`FormulaError`) and map to spreadsheet error codes (`#VALUE!`, `#REF!`, etc.).
- The library is designed to be embedded in both Node.js and browser environments.

## Decisions

Architectural decisions follow standard immutable patterns for the dependency graph to allow safe incremental updates.
