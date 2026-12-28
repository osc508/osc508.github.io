// Serves each version's Markdown beside its page, as /specification/0.3.17/osc508.md, and the latest as /specification/osc508.md.
// They're also still at their old addresses under /spec/, because a Markdown file can't redirect.
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { latest, versions } from "../lib/versions.mjs";

for (const folder of ["public/specification", "public/spec"]) {
  rmSync(folder, { recursive: true, force: true });
  for (const version of versions) {
    mkdirSync(`${folder}/${version}`, { recursive: true });
    copyFileSync(`content/spec/${version}.md`, `${folder}/${version}/osc508.md`);
  }
  copyFileSync(`content/spec/${latest}.md`, `${folder}/osc508.md`);
}
