import { describe, expect, it } from "vitest";
import {
  parseAdminPage,
  parseAdminSearch,
  parseApiLogProvider,
  parseApiLogStatus,
} from "@/modules/admin/services/admin-query";

describe("admin query parsing", () => {
  it("normalizes pagination and search values", () => {
    expect(parseAdminPage("3")).toBe(3);
    expect(parseAdminPage("-1")).toBe(1);
    expect(parseAdminPage("bad")).toBe(1);
    expect(parseAdminSearch("  allen@example.com  ")).toBe("allen@example.com");
  });

  it("accepts only supported API filters", () => {
    expect(parseApiLogStatus("error")).toBe("error");
    expect(parseApiLogStatus("unknown")).toBe("all");
    expect(parseApiLogProvider(" okx ")).toBe("OKX");
  });
});
