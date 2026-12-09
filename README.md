# formula-engine

[![npm version](https://img.shields.io/npm/v/@trysac/formula-engine.svg)](https://www.npmjs.com/package/@trysac/formula-engine)
[![license: MIT](https://img.shields.io/npm/l/@trysac/formula-engine.svg)](LICENSE)
[![CI](https://github.com/Trysac/u407-formula-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/Trysac/u407-formula-engine/actions/workflows/ci.yml)

Zero-dependency spreadsheet formula engine in TypeScript with A1 reference parsing, incremental recalculation via dependency DAG, and cycle detection.

## Problem

Spreadsheet applications often require evaluating complex, interdependent formulas. Existing implementations are either heavy, lack support for incremental recalculation (leading to performance degradation in large sheets), or do not handle cyclic dependencies robustly. This utility provides a headless, typed formula engine optimized for these scenarios.

## Install

```sh
npm install @trysac/formula-engine
```

Requires Node.js 20 or newer. The package ships ES modules with TypeScript declarations.

## Usage

```ts
import { run } from "@trysac/formula-engine";

const out: string[] = [];
const err: string[] = [];
const code = await run(["--eval", "=SUM(1, 2, 3)"], {
  stdout: { write: (s) => out.push(s) },
  stderr: { write: (s) => err.push(s) },
});
console.log(code, out.join("")); // 0 "6\n"
```

## API

- `run(argv: string[], io: CLIOutput): Promise<number>`: Executes the headless CLI formula evaluator. Returns `0` on success or `1` on error.
- `parseCliCellValue(raw: string): CellValue`: Coerces CLI arguments into valid cell values (number, string, boolean, null).
- `DependencyGraph`: Manages cell relationships, topological sorting, and cycle detection.
- `Workbook`: Orchestrates cell state, dependency updates, and formula evaluation.

Limits: Maximum 1024 CLI arguments and 65536 characters per argument.

## Why not spreadsheet-js?

`formula-engine` provides a dedicated, immutable-friendly graph structure for recalculation, whereas alternatives often rely on global mutable state or lack the incremental recalculation DAG needed for performant sheet updates.

## Security

See [docs/SECURITY.md](docs/SECURITY.md).

## Development

```sh
npm install
npm run check
```

## License

[MIT](LICENSE)
