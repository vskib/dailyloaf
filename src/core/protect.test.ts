import { expect, it } from "vitest";
import { createBackup, parseBackup } from "./backup";
import { isProtected, openProtected, protectBackup } from "./protect";

const text = createBackup(
  {
    nickname: "Peñafrancia",
    plan: null,
    incomes: [],
    expenses: [],
    transfers: [],
  },
  new Date(0),
);
const PASSWORD = "yuki likes tuna";
const file = await protectBackup(text, PASSWORD);

it("opens with the same password", async () => {
  expect(isProtected(file)).toBe(true);
  expect(await openProtected(file, PASSWORD)).toBe(text);
});
it("does not open with another password", async () => {
  for (const wrong of ["", "yuki likes tun", "Yuki likes tuna", `${PASSWORD} `])
    expect(await openProtected(file, wrong)).toBeNull();
});
it("shows nothing of the records or the password", () => {
  for (const word of ["Pe", "nickname", "expenses", "tuna"])
    expect(
      Object.keys(JSON.parse(file)).join() + file.slice(0, 200),
    ).not.toContain(word);
  expect(atob(JSON.parse(file).data)).not.toContain("nickname");
});
it("does not open once anything in it is changed", async () => {
  for (const key of ["salt", "iv", "data"]) {
    const raw = JSON.parse(file);
    raw[key] = (raw[key][0] === "A" ? "B" : "A") + raw[key].slice(1);
    expect(await openProtected(JSON.stringify(raw), PASSWORD)).toBeNull();
  }
});
it("makes a different file each time", async () => {
  const again = JSON.parse(await protectBackup(text, PASSWORD));
  const first = JSON.parse(file);
  for (const key of ["salt", "iv", "data"])
    expect(again[key]).not.toBe(first[key]);
});
it("refuses rounds that would hang the phone or protect nothing", async () => {
  for (const rounds of [1, 1e9, -1, 1.5, "600000", null])
    expect(
      await openProtected(
        JSON.stringify({ ...JSON.parse(file), rounds }),
        PASSWORD,
      ),
    ).toBeNull();
});
it("takes a letter with a mark however the phone writes it", async () => {
  const made = await protectBackup(text, "piña colada".normalize("NFC"));
  expect(await openProtected(made, "piña colada".normalize("NFD"))).toBe(text);
});
it("knows a plain backup and anything else from a protected one", async () => {
  for (const other of [text, "", "null", "[]", "{oops", '{"protected":1}'])
    expect(isProtected(other)).toBe(false);
  expect(await openProtected(text, PASSWORD)).toBeNull();
});
it("is refused, not misread, where passwords are not known", () =>
  expect(parseBackup(file)).toEqual({
    ok: false,
    errors: ["This backup was made by a different version of the app."],
  }));
it("handles a very large backup", async () => {
  const large = "₱".repeat(4_000_000);
  expect(
    (await openProtected(await protectBackup(large, PASSWORD), PASSWORD)) ===
      large,
  ).toBe(true);
});
it("brings back every record, a photo too", async () => {
  const data = {
    nickname: "Kai",
    photo: "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    plan: null,
    incomes: [],
    expenses: [],
    transfers: [],
  };
  const plain = createBackup(data, new Date(0));
  expect(plain).toContain("/9j/4AAQ");
  const opened = await openProtected(
    await protectBackup(plain, PASSWORD),
    PASSWORD,
  );
  expect(parseBackup(opened!)).toEqual(parseBackup(plain));
  expect(parseBackup(opened!).ok).toBe(true);
});
