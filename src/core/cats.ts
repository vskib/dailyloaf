/** The cats that can be the mascot. How each one looks is in ui/coats.ts, and which one is chosen in ui/cat.ts. */
export const CATS = [
  { id: "yuki", name: "Yuki" },
  { id: "luna", name: "Luna" },
  { id: "sumi", name: "Sumi" },
] as const;

export type Cat = (typeof CATS)[number]["id"];

export const isCat = (v: unknown): v is Cat => CATS.some((c) => c.id === v);
export const catName = (cat: Cat) => CATS.find((c) => c.id === cat)!.name;
