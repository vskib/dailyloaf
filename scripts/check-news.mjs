// Fails when the app changed but src/core/news.ts has no new entry, because the update message would then not say what is new.
// Run with: npm run check:news [commit to compare with, otherwise what is on GitHub]
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const NEWS = "src/core/news.ts";
/** Whatever ends up on the phone. */
const APP = [
  "src",
  "public",
  "index.html",
  "vite.config.ts",
  "package-lock.json",
  "scripts/icon.svg",
  "scripts/logo.svg",
  "scripts/licenses.ts",
  ":!*.test.ts",
  ":!*.test.tsx",
];
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const ids = (file) => [...file.matchAll(/\bid: "([^"]+)"/g)].map((m) => m[1]);

const base = process.argv[2] || "origin/main";
const changed = git("diff", "--name-only", base, "--", ...APP).trim();
const known = new Set(ids(git("show", `${base}:${NEWS}`)));
const added = ids(readFileSync(NEWS, "utf8")).filter((id) => !known.has(id));

if (changed && !added.length) {
  console.error(
    `The app changed, but the update message would not say what is new. Add an entry at the top of NEWS in ${NEWS}.\n\nChanged:\n${changed}`,
  );
  process.exit(1);
}
console.log(
  changed
    ? `The update message has news: ${added.join(", ")}`
    : "The app did not change.",
);
