import { isMissingValue, parseHumanNumber } from "./cleaningUtils";
import { findOutlierRowIndices } from "./statisticalMethods";

describe("cleaning value normalization", () => {
  test.each(["NA", "N/A", "null", "?", "   "])("recognizes %s as missing", (value) => {
    expect(isMissingValue(value)).toBe(true);
  });

  test("parses written numbers, currency, and parenthesized negatives", () => {
    expect(parseHumanNumber("thirty-two")).toBe(32);
    expect(parseHumanNumber("$52,000")).toBe(52000);
    expect(parseHumanNumber("(1,250.50)")).toBe(-1250.5);
    expect(parseHumanNumber("not a number")).toBeNull();
  });

  test("detects outliers in values represented as currency strings", () => {
    const rows = [100, 110, 120, 130, 1200].map((salary) => ({
      salary: `$${salary}`,
    }));
    expect(findOutlierRowIndices(rows, ["salary"], "iqr")).toEqual(new Set([4]));
  });
});
