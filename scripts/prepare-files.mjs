// Serves each version's Markdown beside its page, as /spec/0.3.17/osc508.md, and the latest as /spec/osc508.md.
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { latest, versions } from "../lib/versions.mjs";

rmSync("public/spec", { recursive: true, force: true });
for (const version of versions) {
  mkdirSync(`public/spec/${version}`, { recursive: true });
  copyFileSync(`content/spec/${version}.md`, `public/spec/${version}/osc508.md`);
}
copyFileSync(`content/spec/${latest}.md`, "public/spec/osc508.md");
