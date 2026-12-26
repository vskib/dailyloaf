import { describe, expect, it } from "vitest";
import {
  activeCategories,
  MAX_OWN,
  removedNames,
  validateCategory,
} from "./categories";
import type { CustomCategory } from "./types";

const own: CustomCategory[] = [
  { id: "l", name: "Laundry", icon: "laundry" },
  { id: "g", name: "Gym", icon: "gym", removed: true },
];
const problem = (text: string, id?: string, list = own) => {
  const result = validateCategory(text, list, id);
  return result.ok ? null : result.errors.name;
};

it("tells the ones in use from the removed ones", () => {
  expect(activeCategories(own).map((c) => c.name)).toEqual(["Laundry"]);
  expect([...removedNames(own)]).toEqual(["Gym"]);
  expect(activeCategories(undefined)).toEqual([]);
});

describe("validateCategory", () => {
  it("tidies the spaces", () =>
    expect(validateCategory("  Date   night ", own)).toEqual({
      ok: true,
      value: "Date night",
    }));
  it("counts an emoji as one character", () =>
    expect(problem("🎮".repeat(16))).toBeNull());
  it.each([
    ["nothing", "   "],
    ["only characters that show nothing", "\u200b"],
    ["17 characters", "a".repeat(17)],
    ["one the app has", "food"],
    ["one already made", "LAUNDRY"],
  ])("refuses %s", (_, text) => expect(problem(text)).toBeTruthy());
  it("can bring back a removed one", () => expect(problem("gym")).toBeNull());
  it("renaming can change only the capitals", () =>
    expect(problem("LAUNDRY", "l")).toBeNull());
  it("renaming never takes a removed one's name, which old expenses still use", () =>
    expect(problem("gym", "l")).toBeTruthy());
  it("stops at the most there can be, but still renames", () => {
    const full = Array.from({ length: MAX_OWN }, (_, i): CustomCategory => ({
      id: `${i}`,
      name: `C${i}`,
      icon: "tag",
    }));
    expect(problem("One more", undefined, full)).toBeTruthy();
    expect(problem("One more", "0", full)).toBeNull();
    expect(
      problem("One more", undefined, [
        ...full.slice(1),
        { ...full[0]!, removed: true },
      ]),
    ).toBeNull();
  });
});
