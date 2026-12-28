import { expect, it } from "vitest";
import { notSaved, Refused } from "./refused";

const named = (name: string, more = {}) =>
  Object.assign(new Error("internal words"), { name }, more);

it("blames storage only when storage is full", () => {
  expect(notSaved(named("QuotaExceededError"))).toMatch(/out of storage/);
  expect(
    notSaved(named("AbortError", { inner: named("QuotaExceededError") })),
  ).toMatch(/out of storage/);
  expect(notSaved(named("AbortError"))).toBe("That was not saved. Try again.");
  expect(notSaved("odd")).toBe("That was not saved. Try again.");
});

it("says why the app itself refused", () =>
  expect(notSaved(new Refused("This expense no longer exists."))).toBe(
    "That was not saved. This expense no longer exists.",
  ));
