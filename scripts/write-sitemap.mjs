// Writes out/sitemap.xml: every page that names its own address as canonical.
// That leaves out redirects, outdated versions, and the newest version of a library at its number instead of /latest/.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const site = "https://osc508.github.io";
const listed = [], bad = [];
for (const file of readdirSync("out", { recursive: true }).filter((f) => /(^|\/)index\.html$/.test(f) && !/^(404|_)/.test(f)).sort()) {
  const address = `${site}/${file.slice(0, -"index.html".length)}`;
  const html = readFileSync(`out/${file}`, "utf8");
  const canonical = / rel="canonical" href="([^"]+)"/.exec(html)?.[1];
  const hidden = / name="robots" content="[^"]*noindex/.test(html);
  // Search engines get mixed messages from a page that has both, and have to guess about one that has neither.
  if (hidden === Boolean(canonical)) bad.push(address);
  else if (canonical && new URL(canonical).href === address) listed.push(address);
}
if (bad.length) {
  console.error(`These pages need either a canonical address or noindex:\n${bad.join("\n")}`);
  process.exit(1);
}
writeFileSync("out/sitemap.xml", `<?xml version="1.0" encoding="utf-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${listed.map((address) => `  <url><loc>${address}</loc></url>`).join("\n")}
</urlset>
`);
console.log(`${listed.length} pages in the sitemap`);
