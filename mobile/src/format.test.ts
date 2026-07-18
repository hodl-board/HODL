import { describe, expect, it } from "vitest";
import { percent } from "./format";

describe("mobile number formatting", () => {
  it("formats decimal market changes as percentages", () => {
    expect(percent(-0.02, "en-US")).toBe("-2.00%");
    expect(percent(0.0125, "en-US")).toBe("+1.25%");
    expect(percent(0, "en-US")).toBe("0.00%");
  });
});
