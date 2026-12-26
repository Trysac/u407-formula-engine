import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { CellError, CellValue } from "../../interfaces/types.js";
import { setClock } from "../../src/functions/date.js";
import { createDefaultFunctionRegistry, evaluateFunction } from "../../src/functions/registry.js";
import type { FunctionArgument, FunctionContext } from "../../src/functions/types.js";

interface Case {
  function: string;
  args: FunctionArgument[];
  expected: unknown;
}

const ctx: FunctionContext = {
  excel1900LeapBug: true,
  getCellValue: () => null as CellValue | CellError,
  getRangeValues: () => [[]] as (CellValue | CellError)[][],
};

function load(name: string): Case[] {
  return JSON.parse(readFileSync(resolve(process.cwd(), "test/fixtures", name), "utf8")) as Case[];
}

/** Functions that need a looser tolerance: name -> tolerance. Empty on purpose. */
const LOOSE: Record<string, number> = {};

function matches(actual: unknown, expected: unknown, tol: number): boolean {
  if (typeof actual === "number" && typeof expected === "number") {
    const diff = Math.abs(actual - expected);
    return diff <= tol * Math.max(1, Math.abs(expected));
  }
  return JSON.stringify(actual) === JSON.stringify(expected);
}

describe("fixture tables at relative tolerance 1e-9", () => {
  beforeAll(() => setClock(() => new Date("2026-03-15T10:30:00Z")));
  afterAll(() => setClock(null));

  const cases = [...load("functions.json"), ...load("functions-extra.json")];

  it("every case matches at 1e-9", () => {
    for (const c of cases) {
      const tol = LOOSE[c.function.toUpperCase()] ?? 1e-9;
      const actual = evaluateFunction(c.function, c.args, ctx);
      expect(
        matches(actual, c.expected, tol),
        `${c.function}(${JSON.stringify(c.args)}) = ${JSON.stringify(actual)}`,
      ).toBe(true);
    }
  });

  it("every registered function has at least 3 cases", () => {
    const counts = new Map<string, number>();
    for (const c of cases) {
      const k = c.function.toUpperCase();
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    for (const name of createDefaultFunctionRegistry().names()) {
      expect(counts.get(name) ?? 0, `${name} fixture cases`).toBeGreaterThanOrEqual(3);
    }
  });

  it("the comparison helper rejects values off by more than 1e-9", () => {
    expect(matches(1 + 1e-6, 1, 1e-9)).toBe(false);
    expect(matches(1 + 1e-12, 1, 1e-9)).toBe(true);
    expect(matches("a", "b", 1e-9)).toBe(false);
  });
});

describe("injected clock", () => {
  it("NOW and TODAY follow setClock and can be reset to the system clock", () => {
    setClock(() => new Date("2026-03-15T10:30:00Z"));
    expect(evaluateFunction("TODAY", [], ctx)).toBe(46096);
    expect(evaluateFunction("NOW", [], ctx)).toBe(46096.4375);
    setClock(null);
    expect(typeof evaluateFunction("NOW", [], ctx)).toBe("number");
  });
});
