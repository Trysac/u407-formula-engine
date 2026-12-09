import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type CLIOutput,
  formatCliOutput,
  MAX_CLI_ARG_LENGTH,
  MAX_CLI_ARGS,
  parseCliCellValue,
  run,
} from "../../src/cli/index.js";

function createMockIO(): CLIOutput & { out: () => string; err: () => string } {
  const outChunks: string[] = [];
  const errChunks: string[] = [];
  return {
    stdout: {
      write(s: string): void {
        outChunks.push(s);
      },
    },
    stderr: {
      write(s: string): void {
        errChunks.push(s);
      },
    },
    out: () => outChunks.join(""),
    err: () => errChunks.join(""),
  };
}

describe("CLI runner", () => {
  it("evaluates '--eval =SUM(1, 2, 3)' and writes '6\\n' to stdout with exit code 0", async () => {
    const io = createMockIO();
    const code = await run(["--eval", "=SUM(1, 2, 3)"], io);
    expect(code).toBe(0);
    expect(io.out()).toBe("6\n");
    expect(io.err()).toBe("");
  });

  it("fails on invalid syntax ['--eval', '=(1+'] with exit code 1 and writes 'SYNTAX_ERROR' to stderr", async () => {
    const io = createMockIO();
    const code = await run(["--eval", "=(1+"], io);
    expect(code).toBe(1);
    expect(io.out()).toBe("");
    expect(io.err()).toContain("SYNTAX_ERROR");
  });

  it("supports --help and -h flags", async () => {
    const ioHelp = createMockIO();
    expect(await run(["--help"], ioHelp)).toBe(0);
    expect(ioHelp.out()).toContain("Usage: formula-engine");

    const ioShort = createMockIO();
    expect(await run(["-h"], ioShort)).toBe(0);
    expect(ioShort.out()).toContain("--eval");
  });

  it("supports inline --eval=<formula> syntax", async () => {
    const io = createMockIO();
    const code = await run(["--eval==10+20*2"], io);
    expect(code).toBe(0);
    expect(io.out()).toBe("50\n");
  });

  it("supports --set pre-populated cells and references", async () => {
    const io = createMockIO();
    const code = await run(
      ["--set", "A1=15", "--set", "B1=27", "--set", "C1==A1+B1", "--eval", "=C1*2"],
      io,
    );
    expect(code).toBe(0);
    expect(io.out()).toBe("84\n");
  });

  it("supports --json initial workbook state and --leap-bug flag", async () => {
    const io = createMockIO();
    const code = await run(
      [
        "--json",
        JSON.stringify({ B1: 10, B2: 20, B3: "=B1+B2" }),
        "--leap-bug",
        "--eval",
        "=B3+DATE(1900, 2, 29)",
      ],
      io,
    );
    expect(code).toBe(0);
    expect(io.out()).toBe("90\n");
  });

  it("formats boolean, null, and string literals accurately", async () => {
    const ioTrue = createMockIO();
    expect(await run(["--eval", "=1=1"], ioTrue)).toBe(0);
    expect(ioTrue.out()).toBe("TRUE\n");

    const ioFalse = createMockIO();
    expect(await run(["--eval", "=1=2"], ioFalse)).toBe(0);
    expect(ioFalse.out()).toBe("FALSE\n");

    const ioNull = createMockIO();
    expect(await run(["--eval", ""], ioNull)).toBe(0);
    expect(ioNull.out()).toBe("\n");

    const ioPlain = createMockIO();
    expect(await run(["--eval", "hello"], ioPlain)).toBe(0);
    expect(ioPlain.out()).toBe("hello\n");
  });

  it("parses and formats primitive CLI cell values directly", () => {
    expect(parseCliCellValue("")).toBeNull();
    expect(parseCliCellValue("NULL")).toBeNull();
    expect(parseCliCellValue("true")).toBe(true);
    expect(parseCliCellValue("FALSE")).toBe(false);
    expect(parseCliCellValue("42.5")).toBe(42.5);
    expect(parseCliCellValue("=A1+1")).toBe("=A1+1");
    expect(parseCliCellValue("text")).toBe("text");
    expect(formatCliOutput(null)).toBe("");
    expect(formatCliOutput(true)).toBe("TRUE");
    expect(formatCliOutput(false)).toBe("FALSE");
    expect(formatCliOutput(123)).toBe("123");
  });

  it("rejects missing or unknown CLI arguments and malformed inputs", async () => {
    const cases: string[][] = [
      [],
      ["--eval"],
      ["--set"],
      ["--set", "INVALID_SET"],
      ["--json"],
      ["--json", "{bad json"],
      ["--json", "[1,2,3]"],
      ["--json", JSON.stringify({ A1: { nested: true } })],
      ["--unknown-flag"],
    ];

    for (const args of cases) {
      const io = createMockIO();
      const exitCode = await run(args, io);
      expect(exitCode).toBe(1);
      expect(io.err()).toContain("SYNTAX_ERROR");
    }
  });

  it("enforces CLI argument count and length limits", async () => {
    const ioTooMany = createMockIO();
    const manyArgs = Array.from({ length: MAX_CLI_ARGS + 1 }, () => "--help");
    expect(await run(manyArgs, ioTooMany)).toBe(1);
    expect(ioTooMany.err()).toContain("CELL_LIMIT_EXCEEDED");

    const ioLongArg = createMockIO();
    const longString = "x".repeat(MAX_CLI_ARG_LENGTH + 1);
    expect(await run([longString], ioLongArg)).toBe(1);
    expect(ioLongArg.err()).toContain("FORMULA_TOO_LONG");

    const ioLongEval = createMockIO();
    expect(await run(["--eval", longString], ioLongEval)).toBe(1);
    expect(ioLongEval.err()).toContain("FORMULA_TOO_LONG");

    const ioLongJson = createMockIO();
    expect(await run(["--json", longString, "--eval", "1"], ioLongJson)).toBe(1);
    expect(ioLongJson.err()).toContain("FORMULA_TOO_LONG");

    const ioFormulaLimit = createMockIO();
    const formulaOver4096 = `=${"1+".repeat(2100)}1`;
    expect(await run(["--eval", formulaOver4096], ioFormulaLimit)).toBe(1);
    expect(ioFormulaLimit.err()).toContain("FORMULA_TOO_LONG");
  });

  it("evaluates arbitrary arithmetic expressions deterministically via property testing", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: -1000, max: 1000 }),
        fc.integer({ min: -1000, max: 1000 }),
        fc.integer({ min: 1, max: 100 }),
        async (a, b, c) => {
          const io = createMockIO();
          const code = await run(["--eval", `=(${a}+${b})*${c}`], io);
          expect(code).toBe(0);
          expect(Number(io.out().trim())).toBe((a + b) * c);
        },
      ),
      { numRuns: 50 },
    );
  });
});
