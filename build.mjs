#!/usr/bin/env node
// Renders spec/osc508.md to spec/index.html. No dependencies.
//   node build.mjs          write the page
//   node build.mjs --check  fail if the page is out of date
import { readFileSync, writeFileSync } from "node:fs";

const at = (p) => new URL(p, import.meta.url);
const source = readFileSync(at("spec/osc508.md"), "utf8");
const landing = readFileSync(at("index.html"), "utf8");

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Same anchors as GitHub, so links inside the Markdown work in both places.
const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");

const lines = source.split("\n");
const headings = [];
let fenced = false;
for (const line of lines) {
  if (line.startsWith("```")) fenced = !fenced;
  const h = !fenced && /^(#{1,6}) (.+)$/.exec(line);
  if (h) headings.push({ level: h[1].length, text: h[2].trim(), id: slug(h[2].trim()) });
}
const ids = new Set(headings.map((h) => h.id));
if (ids.size !== headings.length) throw new Error("Two headings share an anchor");
const sections = new Map(headings.flatMap((h) => {
  const n = /^(\d+(?:\.\d+)?)\.? /.exec(h.text);
  return n ? [[n[1], h.id]] : [];
}));

function inline(text) {
  const kept = [];
  const keep = (html) => `\u0000${kept.push(html) - 1}\u0000`;
  let s = text.replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`));
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => {
    if (href.startsWith("#") && !ids.has(href.slice(1))) throw new Error(`Broken link: ${href}`);
    if (!/^(#|https:\/\/)/.test(href)) throw new Error(`Unexpected link: ${href}`);
    return `${keep(`<a href="${href}">`)}${label}${keep("</a>")}`;
  });
  s = s.replace(/§(\d+(?:\.\d+)?)/g, (ref, n) => {
    if (!sections.has(n)) throw new Error(`Reference to a missing section: ${ref}`);
    return keep(`<a href="#${sections.get(n)}">${ref}</a>`);
  });
  s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/(?<![\w*])\*([^*\s][^*]*)\*(?![\w*])/g, "<em>$1</em>");
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => kept[i]);
}

const cellsOf = (row) => row.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
const isItem = (l) => /^([-*]|\d+\.) /.test(l);
const startsBlock = (l) => !l.trim() || /^(#{1,6} |```|\||---$)/.test(l) || isItem(l);

const out = [];
let section = "";
for (let i = 0; i < lines.length; ) {
  const line = lines[i];
  if (!line.trim() || line === "---") { i++; continue; }

  const h = /^(#{1,6}) (.+)$/.exec(line);
  if (h) {
    const [level, text] = [h[1].length, h[2].trim()];
    const id = slug(text);
    section = text;
    const self = level > 1 ? `<a class="self" href="#${id}" aria-label="Link to this section">#</a>` : "";
    out.push(`<h${level} id="${id}">${inline(text)}${self}</h${level}>`);
    i++;
  } else if (line.startsWith("```")) {
    const end = lines.indexOf("```", i + 1);
    if (end < 0) throw new Error(`Unclosed code block at line ${i + 1}`);
    const code = lines.slice(i + 1, end).join("\n");
    const art = /[─│├└◀▶]/.test(code);
    out.push(`<pre${art ? ' class="art wide"' : ""} tabindex="0" role="region" aria-label="Example: ${esc(section)}"><code>${esc(code)}</code></pre>`);
    i = end + 1;
  } else if (line.startsWith("|")) {
    const rows = [];
    while (lines[i]?.startsWith("|")) rows.push(cellsOf(lines[i++]));
    const [head, , ...body] = rows;
    const bad = body.find((r) => r.length !== head.length);
    if (bad) throw new Error(`Table row has the wrong number of cells: ${bad.join(" | ")}`);
    const th = head.map((c) => `<th scope="col">${c ? inline(c) : '<span class="vh">Details</span>'}</th>`).join("");
    const trs = body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("\n");
    out.push(`<div class="scroll wide" tabindex="0" role="region" aria-label="Table: ${esc(section)}"><table><thead><tr>${th}</tr></thead><tbody>\n${trs}\n</tbody></table></div>`);
  } else if (isItem(line)) {
    const tag = /^\d/.test(line) ? "ol" : "ul";
    const items = [];
    while (lines[i] !== undefined && isItem(lines[i]) && /^\d/.test(lines[i]) === (tag === "ol")) {
      let text = lines[i++].replace(/^([-*]|\d+\.) /, "");
      while (lines[i] !== undefined && !startsBlock(lines[i])) text += " " + lines[i++].trim();
      items.push(`<li>${inline(text)}</li>`);
    }
    out.push(`<${tag}>\n${items.join("\n")}\n</${tag}>`);
  } else {
    let text = lines[i++];
    while (lines[i] !== undefined && !startsBlock(lines[i])) text += "\n" + lines[i++];
    out.push(`<p>${inline(text)}</p>`);
  }
}

const toc = headings.filter((h) => h.level === 2)
  .map((h) => `<li><a href="#${h.id}">${inline(h.text)}</a></li>`).join("\n");

// Reuse the landing page's head and header so the two can't drift apart.
const between = (a, b) => landing.slice(landing.indexOf(a), landing.indexOf(b) + b.length);
const head = between('<link rel="icon"', '<link rel="stylesheet" href="/assets/site.css">');
const header = between('<header class="wrap bar">', "</header>")
  .replace(' aria-current="page"', "")
  .replace('href="/spec/"', 'href="/spec/" aria-current="page"');
const title = `${headings[0].text} (draft)`;

const page = `<!doctype html>
<!-- Generated from osc508.md by build.mjs. Edit that file instead. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="The draft specification of OSC 508, a protocol for terminal programs to send a semantic tree of their interface to the terminal.">
<meta property="og:title" content="${esc(title)}">
<meta property="og:type" content="article">
<meta property="og:url" content="https://osc508.github.io/spec/">
${head}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="top">
  ${header}
</div>
<div class="wrap spec">
<nav class="toc" aria-label="Contents"><details open><summary>Contents</summary><ul>
${toc}
</ul></details></nav>
<main id="main" class="doc">
${out.join("\n")}
</main>
</div>
<footer><div class="wrap"><p><a href="/spec/osc508.md">This document as Markdown</a></p></div></footer>
<script type="module" src="/assets/spec.js"></script>
</body>
</html>
`;

const target = at("spec/index.html");
if (process.argv.includes("--check")) {
  let current = "";
  try { current = readFileSync(target, "utf8"); } catch {}
  if (current !== page) { console.error("spec/index.html is out of date. Run: node build.mjs"); process.exit(1); }
  console.log("spec/index.html is up to date");
} else {
  writeFileSync(target, page);
  console.log(`Wrote spec/index.html (${headings.length} headings)`);
}
