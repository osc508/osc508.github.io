// Every link within the site has to lead to a file, and to a heading if it names one.
// /rust/, /go/ and /typescript/ are other repositories' sites on the same address.
import { existsSync, readdirSync, readFileSync } from "node:fs";

const pages = readdirSync("out", { recursive: true }).filter((f) => /(^|\/)index\.html$/.test(f) && !/^(404|_)/.test(f)).map((f) => `/${f.slice(0, -"index.html".length)}`);
const elsewhere = /^\/(rust|go|typescript)\//;
const html = new Map(pages.map((p) => [p, readFileSync(`out${p}index.html`, "utf8")]));
const bad = [];
let count = 0;
for (const [page, text] of html) {
  // Next.js puts the page's data in scripts, in pieces. A piece that ends just after an href= looks like a link, so only the scripts' own tags count.
  const markup = text.replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/g, "$1");
  for (const [, ref] of markup.matchAll(/ (?:href|src)="([^"]+)"/g)) {
    const url = new URL(ref.replace(/&amp;/g, "&"), `https://site${page}`);
    if (url.host !== "site" || elsewhere.test(url.pathname)) continue;
    count++;
    const path = decodeURIComponent(url.pathname), id = decodeURIComponent(url.hash.slice(1));
    const found = path.endsWith("/") ? html.has(path) && (!id || html.get(path).includes(` id="${id}"`)) : existsSync(`out${path}`);
    if (!found) bad.push(`${page} -> ${ref}`);
  }
}
if (bad.length) {
  console.error(`Broken links:\n${bad.join("\n")}`);
  process.exit(1);
}
console.log(`${pages.length} pages, and all ${count} links between them work`);
