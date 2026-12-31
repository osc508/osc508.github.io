// The version that each library's install steps name, which has to be raised with each release.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const compare = (a, b) => a.localeCompare(b, "en", { numeric: true });

const V = String.raw`\d+(?:\.\d+)+`;
const named = {
  c: [["content/libraries/c.mdx"], [`(?<=osc508/c/v)${V}(?=/)`]],
  java: [["content/libraries/java.mdx"], [`(?<=<version>)${V}(?=</version>)`, `(?<=io\\.github\\.osc508:osc508:)${V}`, `(?<=/osc508/osc508/)${V}(?=/)`, `(?<=osc508-)${V}(?=\\.jar)`]],
  dotnet: [examples(".cs"), [`(?<=^#:package Osc508@)${V}`]],
};
function examples(extension) {
  return (root) => readdirSync(join(root, "content/examples"), { recursive: true }).filter((f) => f.endsWith(extension)).map((f) => join("content/examples", f));
}

/** Names `version` in the pages and examples of `lang`, unless there's a newer one. Returns how many files changed. */
export function raise(root, lang, version) {
  if (!named[lang] || readdirSync(join(root, "content/api", lang)).some((v) => compare(v, version) > 0)) return 0;
  const [files, patterns] = named[lang];
  let changed = 0;
  for (const file of typeof files === "function" ? files(root) : files) {
    const path = join(root, file);
    const before = readFileSync(path, "utf8");
    let after = before;
    for (const p of patterns) {
      // A page that's been rewritten could keep an old version without anyone noticing.
      if (!new RegExp(p, "m").test(before)) throw new Error(`${file} doesn't name a version where it's expected: ${p}`);
      after = after.replace(new RegExp(p, "gm"), version);
    }
    if (after !== before) { writeFileSync(path, after); changed++; }
  }
  return changed;
}
