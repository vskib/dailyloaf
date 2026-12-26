import { describe, expect, it } from "vitest";
import { isPutAway } from "./update";

const later = { day: "2026-12-27", lines: ["Second", "First"] };

describe("isPutAway", () => {
  it("is until the next day", () => {
    expect(isPutAway(later, "2026-12-27", ["Second", "First"])).toBe(true);
    expect(isPutAway(later, "2026-12-28", ["Second", "First"])).toBe(false);
    expect(isPutAway(null, "2026-12-27", ["First"])).toBe(false);
  });

  it("ends when an even newer version has other news", () => {
    expect(isPutAway(later, "2026-12-27", ["Third", "Second", "First"])).toBe(
      false,
    );
  });

  it("stays when there is no list to compare, such as offline", () => {
    expect(isPutAway(later, "2026-12-27", [])).toBe(true);
    expect(isPutAway({ ...later, lines: [] }, "2026-12-27", ["First"])).toBe(
      true,
    );
  });
});
