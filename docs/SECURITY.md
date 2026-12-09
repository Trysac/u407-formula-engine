# Security

## Threat Model

### Defended

- Denial of Service via recursion: The parser enforces `maxExpressionDepth` and formula length limits.
- Injection: The library does not use `eval()` or dynamic execution. All inputs are strictly parsed into an AST.
- Invalid JSON payloads: The `--json` CLI argument is strictly validated to ensure it contains only primitive values and is a flat object.

### Not Defended

- Maliciously constructed formulas causing slow evaluation: While the graph detects cycles, performance degradation via complex formula dependencies (e.g., extremely large chains) is technically possible depending on the consumer's environment.
