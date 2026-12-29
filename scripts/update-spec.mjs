#!/usr/bin/env node
// Adds a released version of the spec, which makes it the latest: npm run update-spec 0.3.18
// It reads the tag from a checkout of osc508/spec beside this one, or from the folder named in SPEC.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { renderSpec } from "../lib/render-spec.mjs";
import { changes } from "../lib/version-changes.mjs";

const version = process.argv[2];
if (!/^\d+(\.\d+)+$/.test(version ?? "")) {
  console.error("Usage: npm run update-spec <version>");
  process.exit(1);
}
const source = execFileSync("git", ["-C", process.env.SPEC ?? "../spec", "show", `v${version}:osc508.md`], { encoding: "utf8", maxBuffer: 1 << 26 });
if (!source.includes(`**Revision ${version} `)) throw new Error(`The document tagged v${version} says it's another revision`);
const { title } = renderSpec(source, { isNew: true }); // stops at a broken reference
if (!title.endsWith(` v${version}`)) throw new Error(`The title of v${version} names another version: ${title}`);
writeFileSync(`content/spec/${version}.md`, source);
console.log(`Added content/spec/${version}.md`);
if (!changes[version]) console.log(`Now add a line about what changed in ${version} to lib/version-changes.mjs`);
