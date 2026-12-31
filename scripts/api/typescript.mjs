// Lists the package's exports with the TypeScript compiler. usage: node typescript.mjs <checkout> <typescript module>
import { createRequire } from "node:module";
import { join, relative } from "node:path";
const [root, tsPath] = process.argv.slice(2);
const ts = createRequire(import.meta.url)(tsPath);
// osc508, osc508/testing, which came in 0.4.1, and osc508/exit, which came in 0.5.0.
const files = ["src/index.ts", "src/testing.ts", "src/exit.ts"].map((file) => join(root, file)).filter((file) => ts.sys.fileExists(file));
const program = ts.createProgram(files, { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, allowImportingTsExtensions: true, noEmit: true, strict: true });
const checker = program.getTypeChecker();
const docOf = (n) => ts.getJSDocCommentsAndTags(n).map((d) => ts.getTextOfJSDocComment(d.comment) ?? "").join("\n");
// The declaration without comments, private members or bodies.
const plain = (n) => n.getSourceFile().text.slice(n.getStart(), n.end);
const strip = (s) => s.replace(/\/\*\*[\s\S]*?\*\/\n?/g, "").replace(/^export /, "").split("\n").filter((l) => l.trim()).join("\n");
const out = [];
const where = (n) => { const f = n.getSourceFile(); return { file: relative(root, f.fileName), line: f.getLineAndCharacterOfPosition(n.getStart()).line + 1 }; };
const type = (n) => { const s = checker.getSignatureFromDeclaration(n); return checker.typeToString(checker.getReturnTypeOfSignature(s), n, ts.TypeFormatFlags.NoTruncation); };
const params = (n) => `(${n.parameters.map((p) => p.getText()).join(", ")})`;
for (let symbol of files.flatMap((file) => checker.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(file))))) {
  if (symbol.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
  const n = symbol.declarations[0];
  const name = symbol.name;
  const at = { doc: docOf(n), ...where(n) };
  if (ts.isFunctionDeclaration(n)) out.push({ name, kind: "function", sig: `function ${name}${params(n)}: ${type(n)}`, ...at });
  else if (ts.isClassDeclaration(n)) {
    const heritage = n.heritageClauses?.map((h) => " " + h.getText()).join("") ?? "";
    const open = n.members.filter((m) => !(m.name && ts.isPrivateIdentifier(m.name)));
    const fields = open.filter(ts.isPropertyDeclaration).map((m) => ({ name: m.name.getText(), sig: strip(plain(m)), doc: docOf(m) }));
    out.push({ name, kind: "class", sig: `class ${name}${heritage}`, members: fields, ...at });
    for (const m of open) {
      const more = { owner: name, doc: docOf(m), ...where(m) };
      if (ts.isConstructorDeclaration(m)) out.push({ name: `new ${name}`, kind: "constructor", sig: `new ${name}${params(m)}`, ...more });
      if (ts.isGetAccessor(m)) out.push({ name: `${name}.${m.name.getText()}`, kind: "property", sig: `get ${m.name.getText()}(): ${type(m)}`, ...more });
      if (ts.isMethodDeclaration(m)) out.push({ name: `${name}.${m.name.getText()}`, kind: "method", sig: `${m.name.getText()}${params(m)}: ${type(m)}`, ...more });
    }
  } else {
    const members = ts.isInterfaceDeclaration(n) ? n.members.map((m) => ({ name: m.name.getText(), sig: strip(plain(m)), doc: docOf(m) })) : [];
    out.push({ name, kind: ts.isInterfaceDeclaration(n) ? "interface" : "type", sig: strip(plain(n)), members, ...at });
  }
}
console.log(JSON.stringify(out, null, 1));
