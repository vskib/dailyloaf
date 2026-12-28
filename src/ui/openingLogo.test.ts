import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const icon = readFileSync("scripts/icon.svg", "utf8");
const css = readFileSync("src/opening.css", "utf8");
const code = readFileSync("src/ui/opening.ts", "utf8");

describe("the logo in the opening animation", () => {
  it("has every moving part once", () => {
    for (const part of ["cat", "ear", "reach", "tip", "coin"])
      expect(icon.split(`class="${part}"`), part).toHaveLength(2);
  });

  it("brings no background, because the icons and the page have their own", () => {
    expect(icon).not.toContain("<rect");
  });

  it("ends with the animation that opening.ts waits for", () => {
    const last = code.match(/animationName === "([^"]+)"/)![1]!;
    expect(css).toContain(`@keyframes ${last} {`);
    const uses = css.match(new RegExp(`${last} [^,;]+`, "g"))!.slice(0, -1);
    expect(uses).toHaveLength(1);
    expect(uses[0]).not.toContain("infinite"); // or the app would never show before the time limit
  });
});
