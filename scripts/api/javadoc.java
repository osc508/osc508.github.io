// Lists the package's public API with the Java compiler's parser. usage: java javadoc.java <checkout>
import com.sun.source.doctree.DocCommentTree;
import com.sun.source.doctree.DocTree;
import com.sun.source.doctree.EndElementTree;
import com.sun.source.doctree.LinkTree;
import com.sun.source.doctree.ParamTree;
import com.sun.source.doctree.StartElementTree;
import com.sun.source.doctree.TextTree;
import com.sun.source.tree.*;
import com.sun.source.util.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.stream.*;
import javax.lang.model.element.Modifier;
import javax.tools.ToolProvider;

class Api {
    static final List<String> found = new ArrayList<>();
    static DocTrees docs;
    static CompilationUnitTree unit;
    static String source, file;

    public static void main(String[] args) throws Exception {
        var root = Path.of(args[0]).toAbsolutePath();
        List<Path> paths;
        try (var all = Files.list(root.resolve("src/main/java/io/github/osc508"))) {
            paths = all.filter(p -> p.toString().endsWith(".java") && !p.endsWith("package-info.java")).sorted().toList();
        }
        var compiler = ToolProvider.getSystemJavaCompiler();
        var files = compiler.getStandardFileManager(null, null, StandardCharsets.UTF_8);
        // It's only parsed, so nothing it imports has to be there.
        var task = (JavacTask) compiler.getTask(null, files, null, List.of("-proc:none"), null, files.getJavaFileObjectsFromPaths(paths));
        docs = DocTrees.instance(task);
        for (var parsed : task.parse()) {
            unit = parsed;
            source = parsed.getSourceFile().getCharContent(true).toString();
            file = root.relativize(Path.of(parsed.getSourceFile().toUri())).toString();
            for (var type : parsed.getTypeDecls())
                if (type instanceof ClassTree c && isPublic(c.getModifiers())) add(c);
        }
        new java.io.PrintStream(System.out, true, StandardCharsets.UTF_8).println("[" + String.join(",\n", found) + "]");
    }

    static void add(ClassTree type) {
        var name = type.getSimpleName().toString();
        var client = name.equals("Client");
        var fields = type.getMembers().stream().filter(VariableTree.class::isInstance).map(VariableTree.class::cast).toList();
        var open = type.getMembers().stream().filter(MethodTree.class::isInstance).map(MethodTree.class::cast)
                .filter(m -> isPublic(m.getModifiers()) && !Set.of("equals", "hashCode", "toString").contains(m.getName().toString())).toList();
        var constructors = open.stream().filter(m -> m.getReturnType() == null).toList();
        // Overloads go together, with the text of the first. That's the one that sets something, where there is one.
        var methods = new LinkedHashMap<String, List<MethodTree>>();
        for (var m : open) if (m.getReturnType() != null) methods.computeIfAbsent(m.getName().toString(), n -> new ArrayList<>()).add(m);
        if (type.getKind() == Tree.Kind.ENUM) {
            var values = fields.stream().filter(f -> f.getModifiers().getFlags().containsAll(Set.of(Modifier.PUBLIC, Modifier.STATIC, Modifier.FINAL))).toList();
            item(name, "enum", head(type) + " {\n" + values.stream().map(v -> "    " + v.getName() + ",\n").collect(Collectors.joining()) + "}", text(doc(type)), type, null,
                    values.stream().map(v -> member(v.getName().toString(), v.getName().toString(), text(doc(v)))).toList());
        } else {
            // A property is a method with a field of the same name. The client's are only for reading, so they get a page each,
            // as its other methods do, except for what's set on it.
            var properties = methods.entrySet().stream()
                    .filter(e -> fields.stream().anyMatch(f -> f.getName().contentEquals(e.getKey())))
                    .filter(e -> e.getValue().stream().noneMatch(m -> m.getModifiers().getFlags().contains(Modifier.STATIC)))
                    .filter(e -> !client || setter(e.getValue().get(0), name)).map(Map.Entry::getKey).toList();
            // How to read a property that can be set is only in its own section.
            var lines = Stream.concat(constructors.stream(), properties.stream().flatMap(p -> methods.get(p).stream().filter(m -> setter(m, name) || !setter(methods.get(p).get(0), name))));
            item(name, "class", head(type) + (client ? "" : " {\n" + lines.map(m -> "    " + signature(m) + "\n").collect(Collectors.joining()) + "}"), text(doc(type)), type, null,
                    properties.stream().map(p -> member(p, methods.get(p).stream().map(Api::signature).collect(Collectors.joining("\n")), text(doc(methods.get(p).get(0))))).toList());
            properties.forEach(methods::remove);
            if (client)
                item("new " + name, "constructor", constructors.stream().map(m -> signature(m).replaceFirst("^public ", "new ")).collect(Collectors.joining("\n")), whole(constructors.get(0)), constructors.get(0), name, List.of());
        }
        methods.forEach((n, overloads) -> item(name + "." + n, "method", overloads.stream().map(Api::signature).collect(Collectors.joining("\n")), whole(overloads.get(0)), overloads.get(0), name, List.of()));
    }

    static boolean isPublic(ModifiersTree modifiers) { return modifiers.getFlags().contains(Modifier.PUBLIC); }

    static boolean setter(MethodTree method, String type) { return !method.getParameters().isEmpty() && method.getReturnType().toString().equals(type); }

    // Where a declaration starts, after its comment and @Override.
    @SuppressWarnings("removal")
    static int start(Tree tree) {
        var at = (int) docs.getSourcePositions().getStartPosition(unit, tree);
        if (!source.startsWith("@Override", at)) return at;
        at += "@Override".length();
        while (Character.isWhitespace(source.charAt(at))) at++;
        return at;
    }

    // The declaration as it's written, on one line and without its body.
    static String head(Tree tree) { return source.substring(start(tree), source.indexOf('{', start(tree))).replaceAll("\\s+", " ").trim(); }

    static String signature(MethodTree method) { return head(method).replace("( ", "("); }

    static DocCommentTree doc(Tree tree) { return docs.getDocCommentTree(TreePath.getPath(unit, tree)); }

    static String text(DocCommentTree doc) { return doc == null ? "" : markdown(doc.getFullBody()); }

    static String whole(MethodTree method) {
        var doc = doc(method);
        if (doc == null) return "";
        var parts = new ArrayList<>(List.of(text(doc)));
        var parameters = doc.getBlockTags().stream().filter(ParamTree.class::isInstance).map(ParamTree.class::cast)
                .map(p -> "- `" + p.getName() + "`: " + sentence(markdown(p.getDescription()))).toList();
        if (!parameters.isEmpty()) parts.add("## Parameters\n\n" + String.join("\n", parameters));
        for (var tag : doc.getBlockTags()) if (tag instanceof com.sun.source.doctree.ReturnTree r) parts.add("## Returns\n\n" + sentence(markdown(r.getDescription())));
        return String.join("\n\n", parts);
    }

    // Tags have no capital letter or full stop, which the rest of the site does.
    static String sentence(String text) {
        text = text.replaceAll("\\s+", " ");
        return (text.startsWith("`") ? text : text.substring(0, 1).toUpperCase(Locale.ROOT) + text.substring(1)) + (text.endsWith(".") ? "" : ".");
    }

    // `Name` becomes a link later, if it's something with a page.
    static String markdown(List<? extends DocTree> nodes) {
        var out = new StringBuilder();
        var block = false;
        for (var node : nodes) {
            switch (node) {
                case TextTree t -> out.append(block ? t.getBody() : t.getBody().replaceAll("\\s*\n\\s*", "\n"));
                case com.sun.source.doctree.LiteralTree l -> out.append(block ? l.getBody().getBody() : "`" + l.getBody().getBody() + "`");
                case LinkTree l -> out.append(l.getLabel().isEmpty() ? "`" + l.getReference().getSignature().replaceAll("\\(.*", "").replaceAll("^#", "").replace('#', '.') + "`" : markdown(l.getLabel()));
                case StartElementTree e when e.getName().contentEquals("p") -> out.append("\n\n");
                case StartElementTree e when e.getName().contentEquals("pre") -> { block = true; out.append("\n\n```text\n"); }
                case EndElementTree e when e.getName().contentEquals("pre") -> {
                    block = false;
                    var from = out.lastIndexOf("```text\n") + 8;
                    var code = out.substring(from).strip().equals("") ? "" : out.substring(from).replaceAll("^\\s*\n|\\s+$", "").stripIndent();
                    out.setLength(from);
                    out.append(code).append("\n```\n\n");
                }
                default -> throw new IllegalStateException("No Markdown for " + node + " in " + file);
            }
        }
        return out.toString().replaceAll("\n{3,}", "\n\n").strip();
    }

    static void item(String name, String kind, String sig, String doc, Tree at, String owner, List<String> members) {
        found.add("{\"name\":" + json(name) + ",\"kind\":" + json(kind) + ",\"sig\":" + json(sig) + ",\"doc\":" + json(doc) + ",\"file\":" + json(file)
                + ",\"line\":" + unit.getLineMap().getLineNumber(start(at)) + (owner == null ? "" : ",\"owner\":" + json(owner)) + ",\"members\":[" + String.join(",", members) + "]}");
    }

    static String member(String name, String sig, String doc) { return "{\"name\":" + json(name) + ",\"sig\":" + json(sig) + ",\"doc\":" + json(doc) + "}"; }

    static String json(String text) {
        var out = new StringBuilder("\"");
        for (var c : text.toCharArray()) out.append(c == '"' || c == '\\' ? "\\" + c : c == '\n' ? "\\n" : c < ' ' ? String.format("\\u%04x", (int) c) : String.valueOf(c));
        return out.append('"').toString();
    }
}
