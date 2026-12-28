// The API reference of the libraries: a page for each public function and type, in every released version.
// It's in content/api, which `npm run add-api` writes.
import { readFileSync, readdirSync } from "node:fs";
import { Marked } from "marked";
import { LANGS } from "../scripts/api/names.mjs";
import { ELSEWHERE } from "./counterparts.mjs";
import { renderSpec, slug as anchor } from "./render-spec.mjs";
import { latest as latestSpec, read } from "./versions.mjs";
export { LANGS };

const newestFirst = (a, b) => b.localeCompare(a, "en", { numeric: true });
const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

export const url = (lang, version, slug) => `/libraries/${lang}/${version}/${slug ? `${slug}/` : ""}`;
// The title of a version's overview.
export const overviewTitle = (lang, version) => `OSC 508 ${LANGS[lang]} library v${version} API Reference`;
export const versions = (lang) => once(lang, () => readdirSync(`content/api/${lang}`).sort(newestFirst));
export const pages = (lang, version) => once(`${lang} ${version}`, () => JSON.parse(readFileSync(`content/api/${lang}/${version}/index.json`, "utf8")));
export const groups = (lang, version) => ["Client", "Functions", "Types"]
  .map((name) => ({ name, pages: pages(lang, version).filter((page) => page.group === name) })).filter(({ pages }) => pages.length);

// The same thing in another language's latest version, or where to look instead.
export function counterparts(lang, from, self) {
  const all = pages(lang, versions(lang)[0]), find = (concept) => all.find((page) => page.concept === concept);
  // Rust's Client::start is two calls elsewhere.
  const names = from === "rust" && self.concept === "new" ? ["new", "start"] : [self.concept];
  const same = names.map(find).filter(Boolean).map((page) => ({ page }));
  if (same.length) return same;
  return (ELSEWHERE[self.concept]?.[lang] ?? []).map(([concept, note]) => {
    const page = concept && find(concept);
    if (concept && !page) throw new Error(`${LANGS[lang]} has nothing called ${concept}`);
    return { page, note: note && marked.parseInline(note) };
  });
}

// What changed, from comparing the signatures in each version.
export function history(lang, version, name) {
  const line = versions(lang).filter((v) => newestFirst(v, version) >= 0);
  return line.flatMap((v, n) => {
    const now = pages(lang, v).find((page) => page.name === name);
    const before = line[n + 1] && pages(lang, line[n + 1]).find((page) => page.name === name);
    if (now && !before) return [{ version: v }];
    return now && now.signature !== before.signature ? [{ version: v, was: before.signature }] : [];
  });
}

const plain = (html) => html.replace(/<[^>]+>/g, "");
const marked = new Marked({
  renderer: {
    heading({ tokens, depth }) { const html = this.parser.parseInline(tokens); return `<h${depth} id="${anchor(plain(html))}">${html}</h${depth}>\n`; },
  },
});

// The comments in the code refer to sections of the spec by number.
const numbered = () => once("spec", () => new Map([...renderSpec(read(latestSpec)).html.matchAll(/<h\d id="([^"]+)">(\d+(?:\.\d+)?)\.? /g)].map(([, id, n]) => [n, id])));
const finish = (html, lang, version) => html
  .replace(/§(\d+(?:\.\d+)?)[a-z]?/g, (ref, n) => (numbered().has(n) ? `<a href="/specification/${latestSpec}/#${numbered().get(n)}">${ref}</a>` : ref))
  .replace(/href="([\w-]+)\.md"/g, (_, slug) => `href="${url(lang, version, slug)}"`)
  .replace(/<p><em>Not described yet\.<\/em><\/p>/g, '<p class="gap">Not described yet.</p>');

export const summary = (lang, version, text) => finish(marked.parseInline(text), lang, version);
export const plainSummary = (text) => plain(marked.parseInline(text)).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

// An example in a comment has no language, or is marked as text. It's either a tree or the library's own language.
const language = ({ text, lang: marked }, lang) => (marked && marked !== "text" ? marked : /^[a-z]+ "/.test(text) ? "tree" : lang);

// A page as its title, its sections, and its parts, which are either HTML or code.
export function page(lang, version, slug) {
  const tokens = marked.lexer(readFileSync(`content/api/${lang}/${version}/${slug}.md`, "utf8"));
  const parts = [];
  for (const token of tokens.slice(1).filter(({ type }) => type !== "space")) {
    if (token.type === "code") parts.push({ code: token.text, lang: language(token, lang) });
    else {
      if (!parts.at(-1)?.tokens) parts.push({ tokens: [] });
      parts.at(-1).tokens.push(token);
    }
  }
  const sections = tokens.filter(({ type, depth }) => type === "heading" && depth === 2)
    .map(({ tokens }) => marked.Parser.parseInline(tokens)).map((html) => ({ id: anchor(plain(html)), html }));
  return { sections, parts: parts.map(({ tokens, ...code }) => (tokens ? { html: finish(marked.parser(tokens), lang, version) } : code)) };
}
