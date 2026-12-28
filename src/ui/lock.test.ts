import { afterEach, beforeEach, expect, test, vi } from "vitest";

let kept: Map<string, string>;
let clock: number;
let running: number;

/** A page of the app. Every page keeps its own memory, but they share what the phone stores. */
const openApp = () => {
  vi.resetModules();
  return import("./lock");
};
const pass = (ms: number) => {
  clock += ms;
  running += ms;
};

beforeEach(() => {
  kept = new Map();
  clock = Date.parse("2026-01-05T09:00:00Z");
  running = 1000;
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  });
  vi.spyOn(Date, "now").mockImplementation(() => clock);
  vi.spyOn(performance, "now").mockImplementation(() => running);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const lockedOut = async () => {
  const app = await openApp();
  await app.setPin("111111");
  for (let i = 0; i < 5; i++) expect(await app.checkPin("999999")).toBe(false);
  expect(app.waitSeconds()).toBe(30);
  return app;
};

test("moving the clock does not change the wait", async () => {
  const app = await lockedOut();
  clock += 86_400_000;
  expect(app.waitSeconds()).toBe(30);
  expect(await app.checkPin("111111")).toBe(false);
  clock -= 2 * 86_400_000;
  expect(app.waitSeconds()).toBe(30);
});

test("the wait ends after 30 seconds, and the next wrong PIN starts it again", async () => {
  const app = await lockedOut();
  pass(10_000);
  expect(app.waitSeconds()).toBe(20);
  pass(20_000);
  expect(app.waitSeconds()).toBe(0);
  expect(await app.checkPin("999999")).toBe(false);
  expect(app.waitSeconds()).toBe(30);
  pass(30_000);
  expect(await app.checkPin("111111")).toBe(true);
  expect(app.waitSeconds()).toBe(0);
});

test("opening the app again goes on with the wait, whatever the clock says", async () => {
  const app = await lockedOut();
  pass(10_000);
  app.waitSeconds();
  clock += 86_400_000;
  running = 5;
  const again = await openApp();
  expect(again.waitSeconds()).toBe(20);
  pass(20_000);
  expect(await again.checkPin("111111")).toBe(true);
});

test("a second tab does not make the wait shorter", async () => {
  const one = await lockedOut();
  const two = await openApp();
  for (let i = 0; i < 10; i++) {
    one.waitSeconds();
    two.waitSeconds();
    pass(1000);
  }
  expect(one.waitSeconds()).toBe(20);
  expect(two.waitSeconds()).toBe(20);
});
