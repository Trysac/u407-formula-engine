import type { CellError, CellValue, FormulaErrorCode } from "../parser/index.js";
import { FormulaError, parseFormula } from "../parser/index.js";
import { Workbook } from "../workbook/index.js";

/**
 * Standard output and error writer streams injected into the CLI runner.
 */
export interface CLIOutput {
  stdout: { write(s: string): void };
  stderr: { write(s: string): void };
}

/**
 * Maximum number of CLI arguments accepted in a single invocation.
 */
export const MAX_CLI_ARGS = 1024;

/**
 * Maximum character length of a single CLI argument.
 */
export const MAX_CLI_ARG_LENGTH = 65536;

const CELL_ASSIGNMENT_REGEX = /^([A-Za-z0-9_!]+\$?[A-Za-z]+\$?[0-9]+|\$?[A-Za-z]+\$?[0-9]+)=(.*)$/s;

const USAGE_TEXT = [
  "Usage: formula-engine [options]",
  "",
  "Options:",
  "  --eval <formula>      Evaluate a formula or literal and print the result",
  "  --set <ref>=<value>   Pre-populate a cell before evaluating",
  "  --json <json>         Load initial cell map from a JSON object string",
  "  --leap-bug            Enable Excel 1900 leap year bug compatibility",
  "  -h, --help            Show this help message",
  "",
].join("\n");

interface ParsedArgs {
  help: boolean;
  evalFormula: string | undefined;
  sets: Array<{ ref: string; value: CellValue }>;
  jsonPayload: string | undefined;
  excel1900LeapBug: boolean;
}

/**
 * Coerces a raw CLI string token into a typed spreadsheet CellValue.
 */
export function parseCliCellValue(raw: string): CellValue {
  if (raw === "") {
    return null;
  }
  if (raw.startsWith("=")) {
    return raw;
  }
  const upper = raw.toUpperCase();
  if (upper === "TRUE") {
    return true;
  }
  if (upper === "FALSE") {
    return false;
  }
  if (upper === "NULL") {
    return null;
  }
  const num = Number(raw);
  if (raw.trim() !== "" && Number.isFinite(num)) {
    return num;
  }
  return raw;
}

/**
 * Formats a evaluated cell result for CLI standard output.
 */
export function formatCliOutput(value: CellValue | CellError): string {
  if (value === null) {
    return "";
  }
  if (typeof value === "boolean") {
    return value ? "TRUE" : "FALSE";
  }
  return String(value);
}

function parseCliArgs(argv: string[]): ParsedArgs {
  if (argv.length > MAX_CLI_ARGS) {
    throw new FormulaError(
      "CELL_LIMIT_EXCEEDED",
      `Too many CLI arguments: ${argv.length} exceeds limit of ${MAX_CLI_ARGS}`,
    );
  }

  const result: ParsedArgs = {
    help: false,
    evalFormula: undefined,
    sets: [],
    jsonPayload: undefined,
    excel1900LeapBug: false,
  };

  let i = 0;
  while (i < argv.length) {
    const arg = argv[i];
    if (arg === undefined) {
      break;
    }
    if (arg.length > MAX_CLI_ARG_LENGTH) {
      throw new FormulaError(
        "FORMULA_TOO_LONG",
        `Argument length ${arg.length} exceeds limit of ${MAX_CLI_ARG_LENGTH}`,
      );
    }

    if (arg === "--help" || arg === "-h") {
      result.help = true;
      i += 1;
      continue;
    }

    if (arg === "--leap-bug") {
      result.excel1900LeapBug = true;
      i += 1;
      continue;
    }

    if (arg === "--eval" || arg === "-e") {
      const next = argv[i + 1];
      if (next === undefined) {
        throw new FormulaError("SYNTAX_ERROR", "Missing formula argument for --eval");
      }
      if (next.length > MAX_CLI_ARG_LENGTH) {
        throw new FormulaError(
          "FORMULA_TOO_LONG",
          `Formula length ${next.length} exceeds limit of ${MAX_CLI_ARG_LENGTH}`,
        );
      }
      result.evalFormula = next;
      i += 2;
      continue;
    }

    if (arg.startsWith("--eval=")) {
      result.evalFormula = arg.slice("--eval=".length);
      i += 1;
      continue;
    }

    if (arg === "--set" || arg === "-s") {
      const next = argv[i + 1];
      if (next === undefined) {
        throw new FormulaError("SYNTAX_ERROR", "Missing assignment argument for --set");
      }
      const match = CELL_ASSIGNMENT_REGEX.exec(next);
      if (!match || !match[1] || match[2] === undefined) {
        throw new FormulaError("SYNTAX_ERROR", "Invalid --set format; expected <REF>=<VALUE>");
      }
      result.sets.push({ ref: match[1], value: parseCliCellValue(match[2]) });
      i += 2;
      continue;
    }

    if (arg === "--json") {
      const next = argv[i + 1];
      if (next === undefined) {
        throw new FormulaError("SYNTAX_ERROR", "Missing JSON payload for --json");
      }
      if (next.length > MAX_CLI_ARG_LENGTH) {
        throw new FormulaError(
          "FORMULA_TOO_LONG",
          `JSON payload length ${next.length} exceeds limit of ${MAX_CLI_ARG_LENGTH}`,
        );
      }
      result.jsonPayload = next;
      i += 2;
      continue;
    }

    throw new FormulaError("SYNTAX_ERROR", `Unknown argument: ${arg.slice(0, 64)}`);
  }

  return result;
}

function parseJsonCells(rawJson: string): Record<string, CellValue> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new FormulaError("SYNTAX_ERROR", "Invalid JSON passed to --json");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new FormulaError("SYNTAX_ERROR", "JSON payload must be a flat object of cell values");
  }
  const out: Record<string, CellValue> = {};
  for (const [key, val] of Object.entries(parsed)) {
    if (
      val === null ||
      typeof val === "number" ||
      typeof val === "string" ||
      typeof val === "boolean"
    ) {
      out[key] = val;
    } else {
      throw new FormulaError("SYNTAX_ERROR", `Invalid cell value in JSON for ${key.slice(0, 32)}`);
    }
  }
  return out;
}

function extractErrorCode(err: unknown): FormulaErrorCode {
  if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code: unknown }).code === "string"
  ) {
    return (err as { code: FormulaErrorCode }).code;
  }
  return "SYNTAX_ERROR";
}

/**
 * Runs the headless formula evaluation CLI.
 *
 * @param argv - Command-line arguments array (excluding node and script path).
 * @param io - Standard output and error stream sinks.
 * @returns Process exit code (`0` on success, `1` on error).
 */
export async function run(argv: string[], io: CLIOutput): Promise<number> {
  try {
    const parsed = parseCliArgs(argv);

    if (parsed.help) {
      io.stdout.write(USAGE_TEXT);
      return 0;
    }

    if (parsed.evalFormula === undefined) {
      throw new FormulaError("SYNTAX_ERROR", "No formula specified. Use --eval <formula>");
    }

    const workbook = new Workbook({
      excel1900LeapBug: parsed.excel1900LeapBug,
    });

    if (parsed.jsonPayload !== undefined) {
      const data = parseJsonCells(parsed.jsonPayload);
      for (const value of Object.values(data)) {
        if (typeof value === "string" && value.startsWith("=")) {
          parseFormula(value);
        }
      }
      workbook.loadJSON(data);
    }

    for (const entry of parsed.sets) {
      if (typeof entry.value === "string" && entry.value.startsWith("=")) {
        parseFormula(entry.value);
      }
      workbook.setCell(entry.ref, entry.value);
    }

    const formulaOrValue = parsed.evalFormula;
    if (formulaOrValue.startsWith("=")) {
      parseFormula(formulaOrValue);
    }

    const targetCell = "__CLI_EVAL_CELL__" in workbook.toJSON() ? "ZZ9999" : "A1";
    const evalRef = parsed.sets.some((s) => s.ref.toUpperCase() === "A1") ? "ZZ9999" : targetCell;

    workbook.setCell(evalRef, parseCliCellValue(formulaOrValue));
    const result = workbook.getValue(evalRef);
    io.stdout.write(`${formatCliOutput(result)}\n`);
    return 0;
  } catch (err: unknown) {
    const code = extractErrorCode(err);
    const message = err instanceof Error ? err.message : String(err);
    const safeMessage = message.slice(0, 180);
    io.stderr.write(`${code}: ${safeMessage}\n`);
    return 1;
  }
}
