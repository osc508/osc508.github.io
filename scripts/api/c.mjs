// Lists what osc508.h and osc508_curses.h declare. usage: node c.mjs <checkout>
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
const clean = (c) => c.replace(/^\/\*|\*\/$/g, "").split("\n").map((l) => l.replace(/^\s*\* ?/, "").trimEnd()).join("\n").trim();
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.trimEnd()).filter((l) => l.trim()).join("\n");
const out = [];
read("osc508.h", "/* What an element is.");
// The part for ncurses, which came in 0.5.0. Its functions are static inline, so they have bodies.
if (existsSync(join(process.argv[2], "osc508_curses.h"))) read("osc508_curses.h", "/* Far from the codes");
console.log(JSON.stringify(out, null, 1));

function read(file, from) {
const text = readFileSync(join(process.argv[2], file), "utf8").replace(/^static inline ([^;{}]*\))\n\{\n[\s\S]*?\n\}$/gm, (all, head) => `${head};${"\n".repeat(all.split("\n").length - 1)}`);
const start = text.indexOf(from);
if (start < 0) throw new Error(`${file} has no "${from}"`);
const re = /(\/\*(?:(?!\*\/)[\s\S])*\*\/\n)?((?:enum|struct)(?: \w+)? \{[\s\S]*?\n\};|#define OSC508_BOOL.*|^(?!\t|#|\/|\s|\}|extern)[\w][^;{}]*\([^;{}]*\)[^;{}]*;)/gm;
re.lastIndex = start;
for (let m; (m = re.exec(text)); ) {
  const [, comment = "", source] = m;
  // Fields that only the library sets are in a struct called priv.
  const decl = source.replace(/\n\s*(?:\/\*(?:(?!\*\/)[\s\S])*\*\/\s*)?struct \{[^{}]*\} priv;/, "");
  const line = text.slice(0, m.index + comment.length).split("\n").length;
  const at = { doc: clean(comment.trim()), file, line };
  const block = /^(enum|struct)(?: (\w+))? \{([\s\S]*)\};$/.exec(decl);
  if (block) {
    const [, kind, name = "osc508_actions", body] = block;
    const members = [];
    if (kind === "enum") for (const p of body.matchAll(/(\/\*(?:(?!\*\/)[\s\S])*\*\/)?\s*(OSC508_\w+)([^,/\n]*),?(?:[ \t]*(\/\*[^\n]*\*\/))?/g))
      members.push({ name: p[2], sig: (p[2] + p[3]).trim(), doc: clean((p[4] ?? (name === "osc508_role" || name === "osc508_actions" ? "" : p[1] ?? "")).trim()) });
    else for (const p of body.matchAll(/(\/\*(?:(?!\*\/)[\s\S])*\*\/)?\s*([a-z][^;/]*);(?:[ \t]*(\/\*[^\n]*\*\/))?/g))
    {
      const doc = clean((p[1] ?? p[3] ?? "").trim());
      const pointer = /\(\*(\w+)\)/.exec(p[2])?.[1];
      if (pointer) { members.push({ name: pointer, sig: p[2].trim() + ";", doc }); continue; }
      // One for each name in a declaration such as "long pos, size;".
      const [first, ...rest] = p[2].trim().split(/,\s*/);
      const type = first.replace(/\s*\**\w+(\[\d+\])?( : 1)?$/, "");
      for (const [i, one] of [first, ...rest].entries()) members.push({ name: /(\w+)(\[\d+\])?( : 1)?$/.exec(one)[1], sig: (i ? `${type} ${one}` : one) + ";", doc });
    }
    out.push({ name, kind, sig: bare(decl), members, ...at });
  } else {
    const name = decl.startsWith("#define") ? "OSC508_BOOL" : /(\w+)\s*\(/.exec(decl)[1];
    out.push({ name, kind: decl.startsWith("#") ? "macro" : "function", sig: decl.replace(/ OSC508_PRINTF\(.*\)/, ""), ...at });
  }
}
}
