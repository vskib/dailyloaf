import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CATS } from "../core/cats";
import { COATS } from "./coats";
import { openingArt, openingCoats } from "./openingArt";

const logo = readFileSync("scripts/logo.svg", "utf8");
const shapes = (svg: string): string[] =>
  svg.match(/<(path|circle|ellipse) [^>]*>/g) ?? [];

describe("openingArt", () => {
  const art = openingArt(logo);

  it("draws exactly the logo, plus the wallet edge the cat hides behind and a white muzzle for Sumi", () => {
    const drawn = shapes(art).map((s) => s.replace(/ class="[^"]*"/, ""));
    const added = drawn.filter((shape) => !shapes(logo).includes(shape));
    expect(added).toHaveLength(2);
    expect(drawn.filter((shape) => !added.includes(shape))).toEqual(
      shapes(logo),
    );
    expect(art).toMatch(/class="muzzle"[^>]*display="none"/); // not for Yuki
  });

  it("names every part that has the coat's color", () => {
    const count = (name: string) => art.split(`class="${name}"`).length - 1;
    const parts = { fur: 5, inner: 2, eye: 2, mouth: 1, nose: 1, toes: 2 };
    for (const [part, times] of Object.entries(parts))
      expect(count(part), part).toBe(times);
  });

  it("has the coat of every cat that is not in the logo, for the opening and the update message", () => {
    const css = openingCoats();
    expect(css).not.toMatch(/undefined|\[object/);
    expect(css).not.toContain("yuki");
    for (const { id } of CATS.filter((c) => c.id !== "yuki"))
      for (const place of [
        `html[data-cat="${id}"] #opening`,
        `.update-peek[data-cat="${id}"]`,
      ]) {
        expect(css).toContain(`${place} .fur{fill:${COATS[id].fur}}`);
        expect(css).toContain(`${place} .eye{fill:${COATS[id].eye}}`);
      }
    expect(css).toContain('html[data-cat="sumi"] #opening .muzzle{display:');
    expect(css).not.toContain(
      'html[data-cat="luna"] #opening .muzzle{display:',
    );
  });

  it("closes every group it opens", () => {
    expect(art.match(/<g[ >]/g)).toHaveLength(art.match(/<\/g>/g)!.length);
  });

  it("names every moving part", () => {
    const count = (name: string) => art.split(`class="${name}"`).length - 1;
    for (const part of [
      "rise",
      "idle",
      "ear-l",
      "ear-r",
      "wallet",
      "paw-l",
      "paw-r",
    ])
      expect(count(part), part).toBe(1);
    expect(count("blink")).toBe(2);
    expect(count("gaze")).toBe(2);
  });

  it("uses ids that cannot clash with the app's own drawings", () => {
    const ids = [...art.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]!);
    const used = [...art.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]!);
    expect(ids.every((id) => id.startsWith("opening-"))).toBe(true);
    expect([...used].sort()).toEqual([...ids].sort());
  });

  it("can be drawn twice on one page, with another edge and view", () => {
    const peek = openingArt(logo, { id: "peek", edge: 331, view: "1 2 3 4" });
    expect(peek).toContain('viewBox="1 2 3 4"');
    expect(peek).toContain("V331H");
    expect(peek).not.toContain("opening-");
    expect(shapes(peek)).toHaveLength(shapes(art).length);
  });

  it("says so when the logo changes in a way it cannot animate", () => {
    expect(() => openingArt("<svg></svg>")).toThrow(/logo/i);
  });
});
