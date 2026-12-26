import { describe, expect, it } from "vitest";
import { catName, CATS, isCat } from "./cats";

describe("the cats", () => {
  it("are Yuki, Luna and Sumi, in that order", () => {
    expect(CATS.map((c) => catName(c.id))).toEqual(["Yuki", "Luna", "Sumi"]);
  });

  it("are told apart from anything else", () => {
    for (const cat of ["yuki", "luna", "sumi"]) expect(isCat(cat)).toBe(true);
    for (const other of [null, undefined, "", "Luna", "constructor", 0])
      expect(isCat(other)).toBe(false);
  });
});
