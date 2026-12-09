# Stack

## Used

| Tool | Purpose | Why |
|---|---|---|
| TypeScript (strict) | Language and type checking | Type safety for formula AST and cell values. |
| Node.js 20+ | Runtime | Native ESM support and LTS stability. |
| Vitest | Testing | Fast, ESM-native test runner. |
| Biome | Lint and format | Combined linting and formatting performance. |

## Discarded

| Tool | Why not |
|---|---|
| Babel | Unnecessary overhead for modern TS/Node. |
| Webpack | We publish raw ESM/TS; no bundling needed for library users. |
