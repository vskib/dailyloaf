// Tests and builds the app, then puts only the built app on the gh-pages branch, which GitHub Pages shows.
// Anything that fails stops it before the published app changes. Run with: npm run publish:site
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BRANCH = "gh-pages";
/** On Windows, Vitest finds no tests when the drive's letter is small. */
const here = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const git = (args, env = {}) =>
  execFileSync("git", args, {
    encoding: "utf8",
    env: { ...process.env, ...env },
  }).trim();
const run = (command) =>
  new Promise((done, fail) =>
    spawn(command, { shell: true, stdio: "inherit", cwd: here }).on(
      "exit",
      (code) =>
        code === 0
          ? done()
          : fail(new Error(`Not published: ${command} failed`)),
    ),
  );

if (git(["status", "--porcelain"]))
  throw new Error("Not published: commit your changes first");
const source = git(["rev-parse", "HEAD"]);

// The last published version, which says what commit it was built from.
let parent = "";
if (git(["ls-remote", "origin", `refs/heads/${BRANCH}`])) {
  git(["fetch", "origin", BRANCH]);
  parent = git(["rev-parse", "FETCH_HEAD"]);
}
const last =
  parent &&
  git(["log", "-1", "--format=%s", parent]).match(/[0-9a-f]{40}/)?.[0];
await run(`npm run check:news -- ${last || "origin/main"}`);
await Promise.all([run("npm test"), run("npm run build")]);
await run("npm run check:browser");

// A list of files of its own, so the working copy and what is staged stay as they are.
const temp = mkdtempSync(join(tmpdir(), "loaf-"));
try {
  const env = { GIT_INDEX_FILE: join(temp, "index") };
  git(
    ["-c", "core.autocrlf=false", "--work-tree=dist", "add", "-A", "-f", "."],
    env,
  );
  const commit = git([
    "commit-tree",
    git(["write-tree"], env),
    ...(parent ? ["-p", parent] : []),
    "-m",
    `Publish ${source}`,
  ]);
  git(["push", "origin", `${commit}:refs/heads/${BRANCH}`]);
  console.log(`Published ${source.slice(0, 7)}`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
