import { describe, expect, it } from "vitest";
import { BADGES, EVERYDAY } from "../core/badges";
import { CATS } from "../core/cats";
import { badgeArt } from "./badgeArt";
import { catArt, type Mood } from "./catArt";
import { poseArt, type Pose } from "./poses";

const MOODS: Mood[] = [
  "asleep",
  "happy",
  "alert",
  "worried",
  "wave",
  "love",
  "think",
  "cool",
  "listen",
];
const POSES: Pose[] = [
  "stand",
  "wave",
  "cheer",
  "walk",
  "stretch",
  "lie",
  "sleep",
];
const OUTFITS = [...EVERYDAY, ...BADGES].map((o) => o.outfit);
const matches = (text: string, pattern: RegExp) =>
  [...text.matchAll(pattern)].map((m) => m[1]!);

/** Clip paths are shared by the whole page, so one drawing must never use another's. */
function expectSound(drawing: string, id: string) {
  const ids = matches(drawing, / id="([^"]*)"/g);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.every((i) => i.startsWith(id))).toBe(true);
  for (const used of matches(drawing, /url\(#([^)]*)\)/g))
    expect(ids).toContain(used);
  expect(drawing).not.toMatch(/undefined|NaN|\[object|[{}]/); // a color left to fill in looks like {fur}
  expect(matches(drawing, /<(g|svg|clipPath)[ >]/g).length).toBe(
    matches(drawing, /<\/(g|svg|clipPath)>/g).length,
  );
}

describe.each(CATS)("$name", ({ id: cat }) => {
  it("can be drawn in every outfit and mood", () => {
    for (const mood of MOODS) {
      const drawings = OUTFITS.map((outfit) =>
        catArt(mood, outfit, "one", cat),
      );
      drawings.forEach((drawing) => expectSound(drawing, "one"));
      expect(new Set(drawings).size).toBe(OUTFITS.length);
    }
  });

  it("can be drawn in every outfit and position", () => {
    for (const pose of POSES) {
      const drawings = OUTFITS.map((outfit) =>
        poseArt(pose, outfit, "one", cat),
      );
      drawings.forEach((drawing) => expectSound(drawing, "one"));
      expect(new Set(drawings).size).toBe(OUTFITS.length);
    }
  });

  it("can stand with the face of every mood", () => {
    const faces = MOODS.map((mood) =>
      poseArt("stand", "cap", "one", cat, mood),
    );
    faces.forEach((drawing) => expectSound(drawing, "one"));
    expect(faces.every((f) => f.includes("yk-mouth"))).toBe(true);
  });
});

describe("the coats", () => {
  it("tell the cats apart in every mood", () => {
    for (const mood of MOODS)
      expect(
        new Set(CATS.map(({ id }) => catArt(mood, "cap", "one", id))).size,
      ).toBe(CATS.length);
  });

  it("tell the cats apart in every position", () => {
    for (const pose of POSES)
      expect(
        new Set(CATS.map(({ id }) => poseArt(pose, "cap", "one", id))).size,
      ).toBe(CATS.length);
  });

  it("are Yuki's when no cat is named", () => {
    expect(catArt("cool", "cap", "one")).toBe(
      catArt("cool", "cap", "one", "yuki"),
    );
  });
});

describe("talking", () => {
  it("has one mouth to rest and one to talk with in every mood", () => {
    for (const mood of MOODS) {
      const drawing = catArt(mood, "cap", "one");
      expect(matches(drawing, /class="(yk-mouth|yk-say)"/g).sort()).toEqual([
        "yk-mouth",
        "yk-say",
      ]);
    }
  });
});

describe("badges", () => {
  it.each(BADGES)("$days days is drawn earned and locked", (badge) => {
    const earned = badgeArt({ ...badge, earnedOn: "2026-01-01" }, "b");
    const locked = badgeArt({ ...badge, earnedOn: null }, "b");
    for (const drawing of [earned, locked]) {
      expectSound(drawing, "b");
      expect(drawing).toContain(`>${badge.days} days<`);
    }
    expect(locked).not.toMatch(/"#[0-9a-f]{3,6}"/); // no colors give the outfit away
  });

  it.each(BADGES)("$days days shows the chosen cat once earned", (badge) => {
    const draw = (earnedOn: string | null) =>
      CATS.map(({ id }) => badgeArt({ ...badge, earnedOn }, "b", id));
    const [yuki, luna, sumi] = draw("2026-01-01");
    expect(new Set([yuki, luna, sumi]).size).toBe(3);
    draw("2026-01-01").forEach((drawing) => expectSound(drawing, "b"));
    // Locked, the coat gives nothing away either.
    const locked = draw(null);
    expect(locked[1]).toBe(locked[0]);
    locked.forEach((drawing) =>
      expect(drawing).not.toMatch(/"#[0-9a-f]{3,6}"/),
    );
  });
});
