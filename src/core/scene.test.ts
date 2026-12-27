import { describe, expect, it } from "vitest";
import { isLate, nextScene } from "./scene";

const now = {
  hour: 14,
  opening: false,
  stretched: false,
  newBadge: false,
  worried: false,
  calm: false,
};

describe("nextScene", () => {
  it("walks in when the app opens, and stays put after that", () => {
    expect(nextScene({ ...now, opening: true })).toBe("walk");
    expect(nextScene(now)).toBeNull();
  });
  it("stretches once each morning, also when the app was left open", () => {
    expect(nextScene({ ...now, hour: 5, opening: true })).toBe("stretch");
    expect(nextScene({ ...now, hour: 11 })).toBe("stretch");
    expect(nextScene({ ...now, hour: 4 })).toBeNull();
    expect(nextScene({ ...now, hour: 12 })).toBeNull();
    const again = { ...now, hour: 8, stretched: true };
    expect(nextScene(again)).toBeNull();
    expect(nextScene({ ...again, opening: true })).toBe("walk");
  });
  it("cheers for a new badge before anything else", () => {
    expect(nextScene({ ...now, hour: 8, opening: true, newBadge: true })).toBe(
      "cheer",
    );
  });
  it("only walks in when the budget is in trouble", () => {
    const worried = { ...now, hour: 8, newBadge: true, worried: true };
    expect(nextScene(worried)).toBeNull();
    expect(nextScene({ ...worried, opening: true })).toBe("walk");
  });
  it("neither walks nor stretches when the phone asks for less motion", () => {
    const calm = { ...now, hour: 8, opening: true, calm: true };
    expect(nextScene(calm)).toBeNull();
    expect(nextScene({ ...calm, newBadge: true })).toBe("cheer");
  });
});

it("is late from 9 in the evening until 5", () => {
  const at = (hour: number) => isLate(new Date(2026, 0, 5, hour, 30));
  expect([20, 21, 23, 0, 4, 5].map(at)).toEqual([
    false,
    true,
    true,
    true,
    true,
    false,
  ]);
});
