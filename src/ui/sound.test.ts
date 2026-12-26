import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseSound, readSound, soundIsOn } from "./sound";

afterEach(() => {
  chooseSound(true);
  vi.unstubAllGlobals();
});

describe("sound", () => {
  it("is on unless it was turned off", () => {
    expect(readSound("off")).toBe(false);
    for (const other of [null, "", "on", "Off", "constructor"])
      expect(readSound(other)).toBe(true);
  });

  it("saves the choice", () => {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      setItem: (key: string, value: string) => saved.set(key, value),
      removeItem: (key: string) => saved.delete(key),
    });
    chooseSound(false);
    expect(soundIsOn()).toBe(false);
    expect(saved).toEqual(new Map([["yuki-sound", "off"]]));
    chooseSound(true);
    expect(soundIsOn()).toBe(true);
    expect(saved.size).toBe(0);
  });

  it("still changes where storage is blocked", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { setItem: blocked, removeItem: blocked });
    chooseSound(false);
    expect(soundIsOn()).toBe(false);
  });
});
