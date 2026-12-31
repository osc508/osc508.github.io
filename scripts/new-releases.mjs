#!/usr/bin/env node
// Finds the released library versions that content/api doesn't have yet, which are the ones after its newest. A release
// counts once people can install it, because the pages name its version in their install steps.
//
//   npm run new-releases            lists them, such as "go 0.4.1"
//   npm run new-releases -- --add   adds them too, with add-api
//
// A library that can't be added doesn't stop the others. In a workflow, the problems go in the file that $PROBLEMS names,
// so that what did work can be published before the run fails. Anywhere else they fail the command.
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { LANGS } from "./api/names.mjs";
import { compare } from "./api/versions.mjs";

const here = resolve(import.meta.dirname, "..");
const add = process.argv.includes("--add");

// Where each version is once it's published. Go and C are installed straight from the tag.
const packages = {
  rust: () => "https://index.crates.io/os/c5/osc508",
  typescript: (v) => `https://registry.npmjs.org/osc508/${v}`,
  python: (v) => `https://pypi.org/pypi/osc508/${v}/json`,
  dotnet: (v) => `https://api.nuget.org/v3-flatcontainer/osc508/${v}/osc508.nuspec`,
  java: (v) => `https://repo1.maven.org/maven2/io/github/osc508/osc508/${v}/osc508-${v}.pom`,
  ruby: (v) => `https://rubygems.org/api/v2/rubygems/osc508/versions/${v}.json`,
};
async function published(lang, version) {
  if (!packages[lang]) return true;
  const url = packages[lang](version);
  const response = await fetch(url);
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  // The list for Rust has a line of JSON for each version.
  return lang !== "rust" || (await response.text()).trim().split("\n").some((l) => JSON.parse(l).vers === version);
}

const problems = [];
const found = [];
for (const lang of Object.keys(LANGS)) {
  try {
    const refs = execFileSync("git", ["ls-remote", "--tags", "--refs", `https://github.com/osc508/${lang}`], { encoding: "utf8" });
    const tags = [...refs.matchAll(/refs\/tags\/v(\d+(?:\.\d+)+)$/gm)].map((m) => m[1]);
    const folder = join(here, "content/api", lang);
    const newest = existsSync(folder) ? readdirSync(folder).sort(compare).at(-1) : undefined;
    for (const version of tags.filter((t) => !newest || compare(t, newest) > 0).sort(compare)) {
      if (await published(lang, version)) found.push([lang, version]);
      else console.error(`${LANGS[lang]} ${version} has a tag, but its package isn't published yet`);
    }
  } catch (error) {
    problems.push(`Couldn't check ${LANGS[lang]} for new releases: ${error.message}`);
  }
}
for (const release of found) console.log(release.join(" "));

if (add && found.length) {
  const libraries = mkdtempSync(join(tmpdir(), "osc508-libraries-"));
  try {
    for (const [lang, version] of found) {
      const name = `${LANGS[lang]} ${version}`;
      const clone = join(libraries, lang);
      if (!existsSync(clone)) execFileSync("git", ["clone", "--quiet", `https://github.com/osc508/${lang}`, clone]);
      const { status, stderr } = spawnSync("node", [join(here, "scripts/add-api.mjs"), lang, version, "--strict"],
        { encoding: "utf8", stdio: ["ignore", "inherit", "pipe"], env: { ...process.env, LIBRARIES: libraries } });
      process.stderr.write(stderr);
      if (!status) continue;
      // With --strict it also fails when it did write the pages, but something on them isn't described.
      const missing = /^Not described: (.*)$/m.exec(stderr)?.[1];
      if (missing) problems.push(`${name} has things that aren't described: ${missing}`);
      else problems.push(`${name} couldn't be added: ${/^\w*Error: .*$/m.exec(stderr)?.[0] ?? "see the log"}`);
    }
  } finally {
    rmSync(libraries, { recursive: true, force: true });
  }
}

for (const p of problems) {
  console.error(p);
  if (process.env.PROBLEMS) appendFileSync(process.env.PROBLEMS, `${p}\n`);
}
if (problems.length && !process.env.PROBLEMS) process.exitCode = 1;
