// Lists a crate's public API from rustdoc's JSON. Signatures are cut from the source, so they read as written.
// usage: node rust.mjs <checkout> <rustdoc.json>
import { readFileSync } from "node:fs";
import { join } from "node:path";
const [root, json] = process.argv.slice(2);
const { index, root: top } = JSON.parse(readFileSync(json, "utf8"));
const files = {};
const source = (f) => (files[f] ??= readFileSync(join(root, f), "utf8").split("\n"));
const cut = (item) => {
  const { filename, begin, end } = item.span;
  const text = source(filename).slice(begin[0] - 1, end[0]).join("\n");
  const indent = /^ */.exec(text)[0];
  return text.split("\n").map((l) => l.startsWith(indent) ? l.slice(indent.length) : l)
    .filter((l) => !/^\s*(#\[|\/\/)/.test(l)).join("\n").replace(/^.*?(?=pub )/s, (s) => s.includes("\n") ? "" : s);
};
const head = (text) => text.replace(/\s*\{[\s\S]*$/, "").replace(/,?$/, "");
const base = (item) => ({ doc: item.docs ?? "", file: item.span.filename, line: item.span.begin[0] });
const out = [];
for (const id of index[top].inner.module.items) {
  let item = index[id];
  if (item.inner.use) item = index[item.inner.use.id];
  if (!item || item.inner.module) continue;
  const kind = Object.keys(item.inner)[0];
  if (kind === "function") { out.push({ name: item.name, kind, sig: head(cut(item)), ...base(item) }); continue; }
  const def = item.inner[kind];
  const ids = kind === "enum" ? def.variants : def.kind?.plain?.fields ?? [];
  const members = ids.map((i) => index[i]).filter((m) => m).map((m) => ({ name: m.name, sig: cut(m).trim().replace(/,$/, ""), doc: m.docs ?? "" }));
  const hidden = kind === "struct" && def.kind?.plain?.has_stripped_fields && !members.length;
  out.push({ name: item.name, kind, sig: hidden ? head(cut(item)) + ";" : cut(item).replace(/\n\s*\n/g, "\n"), members, ...base(item) });
  for (const impl of def.impls.map((i) => index[i]).filter((i) => i && !i.inner.impl.trait))
    for (const m of impl.inner.impl.items.map((i) => index[i]).filter((m) => m?.visibility === "public" && m.inner.function))
      out.push({ name: `${item.name}::${m.name}`, owner: item.name, kind: m.inner.function.sig.inputs[0]?.[0] === "self" ? "method" : "constructor", sig: head(cut(m)), ...base(m) });
}
console.log(JSON.stringify(out, null, 1));
