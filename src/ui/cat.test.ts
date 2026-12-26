import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseCat, chosenCat, onCat, readCat } from "./cat";

afterEach(() => {
  chooseCat("yuki");
  vi.unstubAllGlobals();
});

describe("readCat", () => {
  it("reads what was saved, and is Yuki for anything else", () => {
    for (const cat of ["yuki", "luna", "sumi"]) expect(readCat(cat)).toBe(cat);
    for (const bad of [null, "", "Luna", "constructor", "{"])
      expect(readCat(bad)).toBe("yuki");
  });
});

describe("chooseCat", () => {
  it("saves the cat and tells whoever is listening", () => {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      setItem: (key: string, value: string) => saved.set(key, value),
    });
    const told = vi.fn();
    const stop = onCat(told);
    chooseCat("sumi");
    expect(chosenCat()).toBe("sumi");
    expect(saved).toEqual(new Map([["yuki-cat", "sumi"]]));
    expect(told).toHaveBeenCalledTimes(1);
    stop();
    chooseCat("luna");
    expect(told).toHaveBeenCalledTimes(1);
  });

  it("still changes the cat where storage is blocked", () => {
    vi.stubGlobal("localStorage", {
      setItem: () => {
        throw new Error("blocked");
      },
    });
    const told = vi.fn();
    const stop = onCat(told);
    chooseCat("luna");
    expect(chosenCat()).toBe("luna");
    expect(told).toHaveBeenCalledTimes(1);
    stop();
  });
});
