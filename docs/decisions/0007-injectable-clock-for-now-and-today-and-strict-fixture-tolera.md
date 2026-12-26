# Injectable clock for NOW and TODAY and strict fixture tolerance

Status: accepted (generated, pending human review)

## Context

NOW and TODAY read the system time, so they could not have deterministic fixtures. The fixture runner compared at 1e-5 while promising 1e-9, and some registered functions had no fixtures.

## Decision

Add a module-level setClock in src/functions/date.ts, defaulting to the system clock. Register TRUE and FALSE as functions. Add a strict 1e-9 fixture test and extra fixtures, and fail if any registered function has fewer than 3 cases.

## Consequences

Fixtures are deterministic and tolerance is enforced. Tests must reset the clock with setClock(null). Module-level clock state is shared within a process.
