#!/usr/bin/env node
// Adds the API reference of a released library version to content/api, as Markdown. Run it after each release:
//
//   npm run add-api go 0.2.1
//
// It reads the tag from the checkout next to this one, such as ../go, and doesn't change that checkout. $LIBRARIES can
// name another folder that has the checkouts. If it's the newest version, the install steps and examples name it too.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { LANGS, EXT, code as marked, concept, group, slug } from "./api/names.mjs";
import { raise } from "./api/versions.mjs";

const here = resolve(import.meta.dirname, "..");
const [lang, version, ...flags] = process.argv.slice(2);
if (!(lang in LANGS) || !/^\d+(\.\d+)+$/.test(version ?? "")) {
  console.error(`Usage: npm run add-api <${Object.keys(LANGS).join("|")}> <version>`);
  process.exit(1);
}
const repo = resolve(process.env.LIBRARIES ?? join(here, ".."), lang);
const ref = `v${version}`;
const run = (cmd, args, options = {}) => execFileSync(cmd, args, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "inherit"], ...options });

const target = join(here, "content/api", lang, version);
if (existsSync(target) && !flags.includes("--replace")) throw new Error(`${target} already exists. Pass --replace to write it again.`);

// The version's own source, and what's public in it.
const temp = mkdtempSync(join(tmpdir(), "osc508-"));
try {
  const source = join(temp, "source");
  mkdirSync(source);
  execFileSync("tar", ["x", "-C", source], { input: execFileSync("git", ["-C", repo, "archive", ref], { maxBuffer: 1 << 28 }) });
  const extract = (f) => join(here, "scripts/api", f);
  const items = JSON.parse({
    rust() {
      run("cargo", ["rustdoc", "--locked", "--lib", "--quiet", "--", "-Z", "unstable-options", "--output-format", "json"], { cwd: source, env: { ...process.env, CARGO_TARGET_DIR: join(temp, "target"), RUSTC_BOOTSTRAP: "1" } });
      return run("node", [extract("rust.mjs"), source, join(temp, "target/doc/osc508.json")]);
    },
    go: () => run(process.env.GO ?? "go", ["run", extract("go.go"), source]),
    typescript: () => run("node", [extract("typescript.mjs"), source, join(here, "node_modules/typescript/lib/typescript.js")]),
    python: () => run("python3", [extract("python.py"), source]),
    dotnet: () => run("dotnet", ["run", extract("dotnet.cs"), source]),
    java: () => run(process.env.JAVA ?? "java", [extract("javadoc.java"), source]),
    ruby: () => run(process.env.RUBY ?? "ruby", [extract("ruby.rb"), source]),
    c: () => run("node", [extract("c.mjs"), source]),
  }[lang]());
  for (const i of items) { i.concept = concept(lang, i); i.slug = slug(i); i.members = (i.members ?? []).filter((m) => m.doc !== "private"); }
  if (new Set(items.map((i) => i.slug)).size !== items.length) throw new Error("Two pages have the same address");

  // The shared texts describe the newest version, so they aren't used when an older one is added again.
  const shared = !flags.includes("--comments");
  const out = join(temp, "out");
  mkdirSync(out);
  const missing = [];
  const index = items.map((item) => {
    const text = join(here, "content/api-text", `${item.concept}.md`);
    const full = shared && existsSync(text);
    if (!full && !item.doc) missing.push(item.name);
    const fields = shared ? fieldTexts(item) : new Map();
    const parts = [`# \`${item.name}\``];
    if (item.sig) parts.push("```" + marked(lang) + "\n" + item.sig + "\n```");
    parts.push(full ? own(readFileSync(text, "utf8"), item) : item.doc ? comment(item.doc, item) : "_Not described yet._");
    if (item.members.length) {
      const values = item.members.every((m) => /^[A-Z]/.test(m.name) && / = |^\w+(\(\w+\))?$/.test(m.sig));
      parts.push(values ? "## Values" : ["dotnet", "java"].includes(lang) ? "## Properties" : "## Fields");
      for (const m of item.members) {
        if (values && !m.doc) { parts.push(`- \`${m.sig}\``); continue; }
        if (values) { parts.push(`- \`${m.sig}\`: ${comment(m.doc, item).replace(/\s+/g, " ")}`); continue; }
        const field = fields.get(m.name);
        if (!field && !m.doc) missing.push(`${item.name}.${m.name}`);
        parts.push(`### \`${m.name}\``, "```" + marked(lang) + "\n" + m.sig + "\n```", field ?? (m.doc ? comment(m.doc, item) : "_Not described yet._"));
      }
    }
    writeFileSync(join(out, `${item.slug}.md`), tidy(parts) + "\n");
    // The overview has the first sentence.
    const lead = (full ? own(readFileSync(text, "utf8"), item) : item.doc).trim().split("\n\n")[0].replace(/\s+/g, " ");
    const first = (lead.match(/^.*?[.:](?= [A-Z]|$)/)?.[0] ?? lead).replace(/:$/, ".");
    return { slug: item.slug, name: item.name, short: item.owner === "Client" && item.name !== "New" ? item.name.replace(/^Client(\.|::|#)/, "") : item.name, group: group(item), concept: item.concept,
      signature: item.sig, summary: full ? first : item.doc ? comment(first, item) : "", source: `https://github.com/osc508/${lang}/blob/${ref}/${item.file}#L${item.line}` };
  });
  writeFileSync(join(out, "index.json"), JSON.stringify(index, null, 2) + "\n");
  mkdirSync(join(target, ".."), { recursive: true });
  if (existsSync(target)) renameSync(target, join(temp, "previous"));
  cpSync(out, target, { recursive: true });
  console.log(`Added ${LANGS[lang]} ${version}: ${items.length} pages, ${missing.length} things not described`);
  const raised = raise(here, lang, version);
  if (raised) console.log(`Raised the version in ${raised} ${raised === 1 ? "file" : "files"}`);
  if (flags.includes("--strict") && missing.length) { console.error(`Not described: ${missing.join(", ")}`); process.exitCode = 1; }

  function link(item, self) { return item === self ? `\`${item.name}\`` : `[\`${item.name}\`](${item.slug}.md)`; }
  function named(name, self) {
    const n = name.replace(/^(osc508::|crate::)/, "");
    return items.find((i) => i.name === n) ?? items.find((i) => self && i.owner && i.owner === (self.owner ?? self.name) && i.name.replace(/^.*(\.|::|#)/, "") === n);
  }
  // A shared text, with only what applies to this language, and with its names for things.
  function own(text, self) {
    let only = null;
    const kept = [];
    for (const line of text.split("\n")) {
      const open = /^:::([a-z ]+)$/.exec(line);
      if (open) only = open[1].split(" ");
      else if (line === ":::") only = null;
      else if (!only || only.includes(lang)) kept.push(line);
    }
    return kept.join("\n")
      .replace(/^(\{[a-z.-]+\}(?:, )?)+$/gm, (l) => l.split(", ").filter((n) => items.some((i) => `{${i.concept}}` === n)).join(", "))
      .replace(/^@example$/m, () => "```" + marked(lang) + "\n" + example(self.concept) + "\n```")
      .replace(/^(`[^`]+`)\n: (.*)$/gm, "- $1: $2")
      .replace(/\{([a-z][\w.-]*)\}/g, (_, c) => { const i = items.find((i) => i.concept === c); if (!i) throw new Error(`${LANGS[lang]} has nothing called ${c}`); return link(i, self); });
  }
  // What each field of a type is for, from a section for each in content/api-text/fields. A section lists every name the
  // field has in some language, and {.name} in its text is the field's name in this one.
  function fieldTexts(item) {
    const file = join(here, "content/api-text/fields", `${item.concept}.md`);
    if (!existsSync(file)) return new Map();
    const plain = (n) => n.toLowerCase().replace(/[-_]/g, "");
    const sections = readFileSync(file, "utf8").split(/^## /m).slice(1).map((s) => {
      const end = s.indexOf("\n");
      return { names: s.slice(0, end).split(", ").map(plain), text: s.slice(end + 1).trim() };
    });
    const member = (n) => {
      const names = sections.find((s) => s.names.includes(plain(n)))?.names ?? [plain(n)];
      return item.members.find((m) => names.includes(plain(m.name)));
    };
    return new Map(sections.filter((s) => member(s.names[0])).map((s) => {
      const text = own(s.text, item).replace(/\{\.([\w-]+)\}/g, (_, n) => {
        if (!member(n)) throw new Error(`${item.name} has no field called ${n}`);
        return member(n).name;
      });
      if (!text.trim()) throw new Error(`${item.name}.${member(s.names[0]).name} has an empty text`);
      return [member(s.names[0]).name, text];
    }));
  }
  function example(name) {
    const m = new RegExp(`^([ \\t]*)[^\\n]*#${name}\\b[^\\n]*\\n([\\s\\S]*?)\\n[^\\n]*#end`, "m").exec(readFileSync(join(here, "content/api-text/examples", `${lang}.${EXT[lang]}`), "utf8"));
    if (!m) throw new Error(`No ${name} example in ${LANGS[lang]}`);
    return m[2].split("\n").map((l) => (l.startsWith(m[1]) ? l.slice(m[1].length) : l)).join("\n");
  }
  // A source comment as Markdown, with links instead of each tool's own syntax for them.
  function comment(text, self) {
    if (lang === "python") text = text.replace(/^Args:\n([\s\S]*)$/m, (_, body) => "## Parameters\n\n" + body.split(/\n(?= {4}\w+: )/).map((a) => { const [, n, t] = /^\s*(\w+): ([\s\S]*)$/.exec(a); return `- \`${n}\`: ${t.replace(/\s+/g, " ").trim()}`; }).join("\n"));
    const code = (n) => (named(n, self) ? link(named(n, self), self) : `\`${n}\``);
    let fenced = false;
    return text.split("\n").map((line) => {
      if (line.startsWith("```")) fenced = !fenced;
      if (fenced || /^( {4}|\t)/.test(line)) return line;
      return line.replace(/^# /, "## ")
        .replace(/\{@link (\w+(?:\.\w+)?)\}|\[`([^`\]]+)`\](?:\([^)]*\))?|`([^`]+)`|\[([A-Z][\w.]*)\](?!\()|\b(osc508_\w+)\b|\b(OSC508_[A-Z_]+)\b/g,
          (all, a, b, c, d, e, f) => (d && !named(d, self) ? all : code(a ?? b ?? c ?? d ?? e ?? f)));
    }).join("\n");
  }
  function tidy(parts) { return parts.reduce((all, p) => all + (all ? (/^- /.test(p) && /(^|\n)- [^\n]*$/.test(all) ? "\n" : "\n\n") : "") + p.trim(), ""); }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
