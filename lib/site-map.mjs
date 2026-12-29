// The pages in the menu beside every page, from the files in content.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { posts } from "./posts.mjs";
import { latest } from "./versions.mjs";

const title = (folder, slug) => /^export const title = "(.+)";$/m.exec(readFileSync(`content/${folder}/${slug}.mdx`, "utf8"))[1];
const slugs = (folder) => readdirSync(`content/${folder}`).filter((file) => file.endsWith(".mdx")).map((file) => file.slice(0, -".mdx".length));

// A pattern's examples are the ones that it links to in a list.
const examples = (pattern) => [...readFileSync(`content/patterns/${pattern}.mdx`, "utf8").matchAll(/^- \[(.+)\]\((\/examples\/([^/]+)\/)\)$/gm)]
  .filter(([, , , slug]) => existsSync(`content/examples/${slug}.mdx`))
  .map(([, name, href]) => ({ name, href }));

const pages = (folder, order = slugs(folder)) => order.map((slug) => ({
  name: title(folder, slug).replace(/ (Pattern|Library)$/, "").replace(/^Install /, ""),
  href: `/${folder}/${slug}/`,
  pages: folder === "patterns" ? examples(slug) : [],
}));

export const groups = [
  { name: "Specification", pages: [
    { name: `Latest version (${latest})`, href: `/specification/${latest}/` },
    { name: "Interactive demo", href: "/specification/interactive-demo/" },
    { name: "Sequence diagram", href: "/specification/sequence-diagram/" },
    { name: "Version history", href: "/specification/history/" },
  ] },
  { name: "Downloads", pages: pages("downloads") },
  { name: "Agents", pages: pages("agents") },
  { name: "Patterns", pages: pages("patterns") },
  { name: "Libraries", pages: pages("libraries", ["rust", "go", "typescript", "python", "dotnet", "java", "ruby", "c"]) },
  { name: "Blog", pages: posts.slice(0, 5).map(({ title, href }) => ({ name: title, href })) },
];
