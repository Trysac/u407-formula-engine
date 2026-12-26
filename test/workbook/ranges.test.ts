import { describe, expect, it } from "vitest";
import { Workbook } from "../../src/index.js";

/** A1:A5 holds a number, text, a numeric text, a logical value and a blank; A6 another number. */
function sheet(): Workbook {
  const wb = new Workbook();
  wb.setCell("A1", 10);
  wb.setCell("A2", "total");
  wb.setCell("A3", "7");
  wb.setCell("A4", true);
  wb.setCell("A6", 20);
  return wb;
}

describe("cells of a range that are not numbers", () => {
  it.each([
    ["=SUM(A1:A6)", 30],
    ["=AVERAGE(A1:A6)", 15],
    ["=MIN(A1:A6)", 10],
    ["=MAX(A1:A6)", 20],
    ["=SUM(A2)", 0],
    ["=SUM(A1,A2,A6)", 30],
    ["=AVERAGE(A2:A3)", "#DIV/0!"],
    ["=MAX(A2:A5)", 0],
    ["=AND(A1:A6)", true],
    ["=OR(A2:A3)", "#VALUE!"],
    ['=SUM("total",A1)', "#VALUE!"],
    ['=SUM("7",A1)', 17],
    ["=SUM(TRUE,A1)", 11],
  ])("%s", (formula, expected) => {
    const wb = sheet();
    wb.setCell("C1", formula);
    expect(wb.getValue("C1")).toBe(expected);
  });

  it("NPV skips them without moving the later periods", () => {
    const wb = sheet();
    wb.setCell("C1", "=NPV(0.1,A1:A6)");
    wb.setCell("C2", "=NPV(0.1,A1,A6)");
    expect(wb.getValue("C1")).toBeCloseTo(10 / 1.1 + 20 / 1.21, 12);
    expect(wb.getValue("C2")).toBe(wb.getValue("C1"));
  });

  it("errors in a range still win", () => {
    const wb = sheet();
    wb.setCell("A5", "=1/0");
    wb.setCell("C1", "=SUM(A1:A6)");
    expect(wb.getValue("C1")).toBe("#DIV/0!");
  });
});
