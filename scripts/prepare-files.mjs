// The spec's Markdown is served beside its page, as /spec/osc508.md.
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/spec", { recursive: true });
copyFileSync("content/osc508.md", "public/spec/osc508.md");
