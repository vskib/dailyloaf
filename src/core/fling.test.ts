import { describe, expect, it } from "vitest";
import {
  glide,
  leave,
  resist,
  speedAt,
  springHome,
  springMs,
  unresist,
} from "./fling";

describe("speedAt", () => {
  const steady = [0, 20, 40, 60, 80].map((at) => ({ at, y: at * 1.25 }));

  it("is the speed of the last moments, in pixels a second", () => {
    expect(speedAt(steady, 90)).toBeCloseTo(1250);
  });

  it("is nothing after a rest, or with too little to go by", () => {
    expect(speedAt(steady, 300)).toBe(0);
    expect(speedAt([{ at: 0, y: 5 }], 10)).toBe(0);
    expect(speedAt([], 10)).toBe(0);
  });

  it("goes by the last direction", () => {
    const back = [
      { at: 0, y: 0 },
      { at: 100, y: 300 },
      { at: 150, y: 250 },
    ];
    expect(speedAt(back, 155)).toBeLessThan(0);
  });
});

it("glides further the faster it was thrown, and either way", () => {
  expect(glide(1000)).toBeCloseTo(499);
  expect(glide(-1000)).toBeCloseTo(-499);
  expect(glide(0)).toBe(0);
});

describe("resist", () => {
  it("follows less and less, and never further than the edge gives", () => {
    const at = [10, 100, 1000, 100000].map(resist);
    expect(at[0]).toBeLessThan(10);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at.at(-1)).toBeLessThan(100);
    expect(resist(-50)).toBeCloseTo(-resist(50));
  });

  it("can be undone, so something caught there does not jump", () => {
    for (const y of [-300, -20, 0, 20, 300])
      expect(unresist(resist(y))).toBeCloseTo(y);
  });
});

describe("springHome", () => {
  it("goes from where it was to its place", () => {
    const frames = springHome(200, 0);
    expect(frames[0]).toBe(200);
    expect(frames.at(-1)).toBe(0);
    expect(Math.min(...frames)).toBe(0);
    expect(springMs(frames)).toBeLessThan(700);
  });

  it("goes on at the speed of the finger", () => {
    const frames = springHome(100, 1200);
    expect(frames[1]).toBeGreaterThan(100);
    expect(Math.min(...springHome(100, -4000))).toBeLessThan(0);
  });
});

describe("leave", () => {
  it("is quicker after a flick, within reason", () => {
    expect(leave(500, 0).ms).toBe(260);
    expect(leave(500, 5000).ms).toBe(200);
    expect(leave(500, 90000).ms).toBe(140);
    expect(leave(500, -300)).toEqual(leave(500, 0));
    expect(leave(0, 500).ms).toBe(140);
  });
});
