import { describe, expect, it } from "vitest";
import { isHoldingVisible } from "./holding-visibility";

describe("holding visibility", () => {
  it("always hides negative and invalid values", () => {
    expect(isHoldingVisible(-0.01, false)).toBe(false);
    expect(isHoldingVisible(-0.01, true)).toBe(false);
    expect(isHoldingVisible(Number.NaN, false)).toBe(false);
  });

  it("keeps zero unless the small balance preference is enabled", () => {
    expect(isHoldingVisible(0, false)).toBe(true);
    expect(isHoldingVisible(0, true)).toBe(false);
  });

  it("hides values strictly below one dollar when enabled", () => {
    expect(isHoldingVisible(0.99, true)).toBe(false);
    expect(isHoldingVisible(1, true)).toBe(true);
    expect(isHoldingVisible(0.99, false)).toBe(true);
  });
});
