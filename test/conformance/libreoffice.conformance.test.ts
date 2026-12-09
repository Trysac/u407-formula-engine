import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Workbook } from "../../src/workbook/index.js";

const TOTAL_FORMULAS = 20000;
const RELATIVE_TOLERANCE = 1e-9;
const REQUIRED_MATCH_RATIO = 0.99;

function findLibreOfficeBinary(): string | null {
  for (const candidate of ["libreoffice", "soffice"]) {
    const check = spawnSync(candidate, ["--version"], { encoding: "utf8", timeout: 10000 });
    if (check.status === 0) {
      return candidate;
    }
  }
  return null;
}

/**
 * Deterministic xorshift32 PRNG for reproducible conformance corpus generation.
 */
function createPrng(seed: number): () => number {
  let state = seed | 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function generateTypedFormulas(count: number, seed = 20260101): string[] {
  const rand = createPrng(seed);
  const int = (min: number, max: number): number => Math.floor(rand() * (max - min + 1)) + min;
  const words = ["Alpha", "Beta", "Gamma", "Delta", "Omega", "Sigma", "Sheet", "Calc"];
  const formulas: string[] = [];

  for (let i = 0; i < count; i += 1) {
    const kind = i % 10;
    switch (kind) {
      case 0: {
        const a = int(-500, 500);
        const b = int(-500, 500);
        const c = int(1, 250);
        formulas.push(`=(${a}+${b})*${c}`);
        break;
      }
      case 1: {
        const a = int(1, 500);
        const b = int(1, 500);
        const c = int(1, 500);
        const d = int(1, 500);
        formulas.push(`=SUM(${a}, ${b}, ${c}, ${d})`);
        break;
      }
      case 2: {
        const a = int(10, 200);
        const b = int(10, 200);
        const c = int(10, 200);
        formulas.push(`=AVERAGE(${a}, ${b}, ${c})`);
        break;
      }
      case 3: {
        const num = int(-10000, 10000) / 100;
        const digits = int(0, 3);
        formulas.push(`=ROUND(${num}, ${digits})`);
        break;
      }
      case 4: {
        const a = int(1, 100);
        const b = int(1, 100);
        const t = int(100, 999);
        const f = int(1, 99);
        formulas.push(`=IF(${a}>${b}, ${t}, ${f})`);
        break;
      }
      case 5: {
        const a = int(1, 999);
        const b = int(1, 999);
        const c = int(1, 999);
        formulas.push(`=MAX(${a}, ${b}, ${c})-MIN(${a}, ${b}, ${c})`);
        break;
      }
      case 6: {
        const w1 = words[int(0, words.length - 1)] ?? "Alpha";
        const w2 = words[int(0, words.length - 1)] ?? "Beta";
        formulas.push(`=LEN("${w1}")+LEN("${w2}")`);
        break;
      }
      case 7: {
        const n = int(1, 500);
        const d = int(2, 25);
        formulas.push(`=MOD(${n}, ${d})+ABS(${-n})`);
        break;
      }
      case 8: {
        const base = int(2, 9);
        const exp = int(2, 5);
        formulas.push(`=POWER(${base}, ${exp})+SQRT(${base * base})`);
        break;
      }
      default: {
        const rate = int(2, 10) / 100;
        const nper = int(12, 60);
        const pv = -int(1000, 10000);
        formulas.push(`=PMT(${rate}/12, ${nper}, ${pv})`);
        break;
      }
    }
  }

  return formulas;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * The `of:` namespace is OpenFormula, which separates function arguments with `;`.
 * The generated corpus has no commas inside string literals, so a plain swap is exact.
 */
function toOpenFormula(formula: string): string {
  return formula.replace(/,/g, ";");
}

function buildFlatOdsXml(formulas: string[]): string {
  const rows = formulas
    .map(
      (f) =>
        `<table:table-row><table:table-cell table:formula="of:${escapeXml(toOpenFormula(f))}"/></table:table-row>`,
    )
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<office:document xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"',
    '  xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"',
    '  xmlns:of="urn:oasis:names:tc:opendocument:xmlns:of:1.2"',
    '  office:mimetype="application/vnd.oasis.opendocument.spreadsheet"',
    '  office:version="1.2">',
    "  <office:body>",
    "    <office:spreadsheet>",
    '      <table:table table:name="Conformance">',
    rows,
    "      </table:table>",
    "    </office:spreadsheet>",
    "  </office:body>",
    "</office:document>",
  ].join("\n");
}

function valuesMatchAtTolerance(actual: unknown, expectedRaw: string, relTol: number): boolean {
  const trimmed = expectedRaw.trim().replace(/^"|"$/g, "");
  if (typeof actual === "number") {
    const expectedNum = Number(trimmed);
    if (!Number.isFinite(expectedNum)) {
      return false;
    }
    const diff = Math.abs(actual - expectedNum);
    if (diff <= relTol) {
      return true;
    }
    const scale = Math.max(Math.abs(actual), Math.abs(expectedNum), 1e-12);
    return diff / scale <= relTol;
  }
  return String(actual).toUpperCase() === trimmed.toUpperCase();
}

const libreOfficeBin = findLibreOfficeBinary();

describe("LibreOffice headless conformance suite", () => {
  it.skipIf(!libreOfficeBin)(
    "WHEN the CI conformance job evaluates 20000 random typed formulas in this engine and in LibreOffice headless THEN at least 99 percent of values match at relative tolerance 1e-9",
    () => {
      const bin = libreOfficeBin as string;
      const formulas = generateTypedFormulas(TOTAL_FORMULAS);
      expect(formulas.length).toBe(20000);

      const workDir = mkdtempSync(join(tmpdir(), "formula-conformance-"));
      try {
        const fodsPath = join(workDir, "conformance.fods");
        const csvPath = join(workDir, "conformance.csv");
        writeFileSync(fodsPath, buildFlatOdsXml(formulas), "utf8");

        execFileSync(
          bin,
          [
            "--headless",
            "--norestore",
            "--nologo",
            "--convert-to",
            // Token 9 = false: export full-precision values, not the displayed (rounded) text.
            "csv:Text - txt - csv (StarCalc):44,34,76,1,,0,false,true,false",
            "--outdir",
            workDir,
            fodsPath,
          ],
          { stdio: "pipe", timeout: 120000 },
        );

        const csvLines = readFileSync(csvPath, "utf8").trim().split(/\r?\n/);
        expect(csvLines.length).toBe(TOTAL_FORMULAS);

        const wb = new Workbook();
        let matches = 0;
        for (let i = 0; i < TOTAL_FORMULAS; i += 1) {
          const formula = formulas[i] as string;
          const expectedStr = csvLines[i] ?? "";
          wb.setCell("A1", formula);
          const actual = wb.getValue("A1");
          if (valuesMatchAtTolerance(actual, expectedStr, RELATIVE_TOLERANCE)) {
            matches += 1;
          }
        }

        const matchRatio = matches / TOTAL_FORMULAS;
        expect(matchRatio).toBeGreaterThanOrEqual(REQUIRED_MATCH_RATIO);
      } finally {
        rmSync(workDir, { recursive: true, force: true });
      }
    },
    180000,
  );
});
