import { describe, expect, it } from "vitest";
import type { Income } from "../core/types";
import { hasRecords, isBrowserOnIphone } from "./install";

const SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";

describe("isBrowserOnIphone", () => {
  it("is true in any browser on an iPhone", () => {
    expect(isBrowserOnIphone(SAFARI, false)).toBe(true);
    expect(
      isBrowserOnIphone(
        SAFARI.replace("Version/26.0", "CriOS/140.0.0.0"),
        false,
      ),
    ).toBe(true);
  });

  it("is false once Loaf is opened from the Home Screen", () => {
    expect(isBrowserOnIphone(SAFARI, true)).toBe(false);
  });

  it.each([
    "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
  ])("is false on other devices: %s", (userAgent) => {
    expect(isBrowserOnIphone(userAgent, false)).toBe(false);
  });
});

describe("hasRecords", () => {
  const empty = { plan: null, incomes: [], expenses: [], transfers: [] };
  it("is false for someone new, also with a nickname", () => {
    expect(hasRecords(empty)).toBe(false);
    expect(hasRecords({ ...empty, nickname: "Kai" })).toBe(false);
  });

  it("is true with money added", () => {
    const income = { id: "a", amount: 100 } as Income;
    expect(hasRecords({ ...empty, incomes: [income] })).toBe(true);
  });
});
