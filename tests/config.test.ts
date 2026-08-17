import { describe, expect, it } from "bun:test";
import { parseDate, validateGender, validateNumberInRange } from "../src/config";

describe("configuration validators", () => {
  it("defaults an empty gender selection to no preference", () => {
    expect(validateGender("")).toBe("F");
    expect(validateGender(" e ")).toBe("E");
    expect(validateGender("K")).toBe("K");
    expect(validateGender("doctor")).toBeNull();
  });

  it("accepts only whole numbers in a configured range", () => {
    const validate = validateNumberInRange(1, 30);
    expect(validate("15")).toBe(15);
    expect(validate("1.5")).toBeNull();
    expect(validate("15minutes")).toBeNull();
    expect(validate("31")).toBeNull();
  });

  it("parses supported date formats without accepting partial relative values", () => {
    expect(parseDate("+15")).not.toBeNull();
    expect(parseDate("+15days")).toBeNull();
    expect(parseDate("31.02.2026")).toBeNull();
    expect(parseDate("17.08.2026", true)).toBe("2026-08-17 23:59:59");
  });
});
