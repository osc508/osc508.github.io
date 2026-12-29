"""Lists the package's public API with ast. usage: python3 python.py <checkout>"""
import ast, inspect, json, pathlib, re, sys

root = pathlib.Path(sys.argv[1])
out, trees = [], {}
for path in sorted((root / "src/osc508").glob("_*.py")):
    trees[path] = ast.parse(path.read_text())
names = next(ast.literal_eval(n.value) for p, t in trees.items() if p.name == "__init__.py"
             for n in t.body if isinstance(n, ast.Assign) and n.targets[0].id == "__all__")

def note(body, i):
    n = body[i + 1] if i + 1 < len(body) else None
    ok = isinstance(n, ast.Expr) and isinstance(n.value, ast.Constant) and isinstance(n.value.value, str)
    return inspect.cleandoc(n.value.value) if ok else ""

def sig(f):
    f = ast.parse(ast.unparse(f)).body[0]
    f.body, f.decorator_list = [ast.Pass()], []
    return re.sub(r":\n\s+pass$", "", ast.unparse(f)).replace("'", '"')

for path, tree in trees.items():
    file = str(path.relative_to(root))
    for i, n in enumerate(tree.body):
        at = {"file": file, "line": n.lineno}
        if isinstance(n, ast.FunctionDef) and n.name in names:
            out.append({"name": n.name, "kind": "function", "sig": sig(n), "doc": ast.get_docstring(n) or "", **at})
        elif isinstance(n, ast.Assign) and getattr(n.targets[0], "id", "") in names:
            out.append({"name": n.targets[0].id, "kind": "type", "sig": ast.get_source_segment(path.read_text(), n), "doc": note(tree.body, i), **at})
        elif isinstance(n, ast.ClassDef) and n.name in names:
            fields = [(j, m) for j, m in enumerate(n.body) if isinstance(m, ast.AnnAssign)]
            deco = "".join(f"@{ast.unparse(d)}\n" for d in n.decorator_list)
            head = f"{deco}class {n.name}" + (f"({', '.join(map(ast.unparse, n.bases))})" if n.bases else "")
            body = "".join("\n    " + ast.unparse(m).replace("'", '"') for _, m in fields)
            out.append({"name": n.name, "kind": "class", "sig": head + (":" + body if body else ""), "doc": (ast.get_docstring(n) or "").partition("\n\nArgs:")[0], **at,
                        "members": [{"name": m.target.id, "sig": ast.unparse(m).replace("'", '"'), "doc": note(n.body, j)} for j, m in fields]})
            for m in n.body:
                if not isinstance(m, ast.FunctionDef) or (m.name.startswith("_") and m.name != "__init__"): continue
                prop = any(ast.unparse(d) == "property" for d in m.decorator_list)
                ctor = m.name == "__init__"
                out.append({"name": n.name + ("()" if ctor else "." + m.name), "owner": n.name, "kind": "constructor" if ctor else "property" if prop else "method",
                            "sig": sig(m).replace("def __init__(self, ", f"{n.name}(").replace(" -> None", "") if ctor else ("@property\n" if prop else "") + sig(m),
                            "doc": (ast.get_docstring(n) or "").partition("\n\nArgs:")[2] and "Args:" + ast.get_docstring(n).partition("\n\nArgs:")[2] if ctor else ast.get_docstring(m) or "", "file": file, "line": m.lineno})
print(json.dumps(out, indent=1, ensure_ascii=False))
