# Project record: formula-engine

## Objective

Provide a robust, headless spreadsheet formula engine that computes results matching Excel/LibreOffice standards, specifically designed for performance in automated workflows.

## Scope

- Formula parsing (tokens, AST).
- Dependency graph for incremental recalculation.
- Built-in function library (Finance, Math, Logic, Date, Text).
- CLI runner for headless integration.

## Out of Scope

- UI/UX or spreadsheet rendering.
- File I/O for native Excel formats (.xlsx parsing/writing).

## Effort metrics

| Metric | Value |
|---|---|
| Tokens (input / output) | 2652986 / 66253 |
| Hours (human) | pending measurement |
| Cost (USD) | 2.4469 |

## Factory run formula-engine-cli (measured from API usage)

| Date (UTC) | Phase | Model | Batch | Input | Output | Cache write | Cache read | Cost (USD) |
|---|---|---|---|---|---|---|---|---|
| 2026-12-09 | generation | google/gemini-4-argon | yes | 10327 | 8139 | 0 | 0 | 0.2041 |
| 2026-12-09 | audit | google/gemini-3.8-flash | no | 180490 | 744 | 0 | 834030 | 0.2007 |
| 2026-12-09 | docs | google/gemini-3.1-flash-lite | no | 26683 | 1878 | 0 | 0 | 0.0095 |

Total: $0.4143. Prices: vertex line, as measured by its adapter. Providers serve the current version of each model id, so the date tells which version answered; versions, launch stages and price sources per line are in the factory's model register (docs/MODELS.md).
