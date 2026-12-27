import { describe, expect, it } from "vitest";
import { readOutfitChoice } from "./outfit";

describe("readOutfitChoice", () => {
  it("reads what was chosen, whatever was worn last", () => {
    expect(readOutfitChoice('{"outfit":"chef"}', "cap")).toBe("chef");
    expect(readOutfitChoice('{"outfit":"pirate"}', null)).toBe("pirate");
  });

  it("keeps what a phone from before the wardrobe wore last", () => {
    // Nothing chosen, so the newest badge had put its outfit on.
    expect(readOutfitChoice(null, "street")).toBe("street");
    // Chosen, and then overtaken by a higher badge.
    expect(readOutfitChoice('{"outfit":"cozy","highest":7}', "dj")).toBe("dj");
    expect(readOutfitChoice('{"outfit":"cap","highest":7}', "cap")).toBe("cap");
  });

  it("does the same when the choice is damaged", () => {
    for (const bad of [
      "",
      "{",
      "null",
      "5",
      "[]",
      '{"outfit":"constructor"}',
      '{"outfit":5}',
    ]) {
      expect(readOutfitChoice(bad, "royal")).toBe("royal");
      expect(readOutfitChoice(bad, null)).toBeNull();
      expect(readOutfitChoice(bad, "constructor")).toBeNull();
    }
  });
});
