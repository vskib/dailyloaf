import { describe, expect, it } from "vitest";
import { NEWS, newLines, type News } from "./news";

const a: News = { id: "a", lines: ["First"] };
const b: News = { id: "b", lines: ["Second", "Third"] };
const c: News = { id: "c", lines: ["Fourth"] };

describe("newLines", () => {
  it("has the lines of every update this version does not know, newest first", () => {
    expect(newLines([c, b, a], [a])).toEqual(["Fourth", "Second", "Third"]);
  });

  it("has nothing when this version knows them all", () => {
    expect(newLines([b, a], [b, a])).toEqual([]);
    expect(newLines([a], [b, a])).toEqual([]);
    expect(newLines([], [a])).toEqual([]);
  });

  it("has nothing for something that is not a list", () => {
    for (const damaged of [null, undefined, "news", 5, { id: "c" }])
      expect(newLines(damaged, [a])).toEqual([]);
  });

  it("leaves out damaged entries and lines, and keeps the rest", () => {
    const damaged = [
      null,
      "c",
      { lines: ["No id"] },
      { id: "d" },
      { id: "e", lines: "Not a list" },
      { id: "f", lines: [5, null, "  ", "Kept"] },
      c,
    ];
    expect(newLines(damaged, [a])).toEqual(["Kept", "Fourth"]);
  });
});

describe("NEWS", () => {
  it("gives every update an id of its own", () => {
    const ids = NEWS.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("says one to three short things about each", () => {
    for (const { id, lines } of NEWS) {
      expect(lines.length, id).toBeGreaterThanOrEqual(1);
      expect(lines.length, id).toBeLessThanOrEqual(3);
      for (const line of lines) {
        expect(line, id).toBe(line.trim());
        expect(line.length, line).toBeGreaterThan(0);
        expect(line.length, line).toBeLessThanOrEqual(50);
      }
    }
  });

  it("is new to a version that knows nothing yet", () => {
    expect(newLines(NEWS, [])).toEqual(NEWS.flatMap((n) => n.lines));
    expect(newLines(NEWS)).toEqual([]);
  });
});
