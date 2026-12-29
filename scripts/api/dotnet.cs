#:package Microsoft.CodeAnalysis.CSharp@5.9.0
// Lists the package's public API with the C# compiler's parser. usage: dotnet run dotnet.cs <checkout>
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

var root = Path.GetFullPath(args[0]);
var found = new JsonArray();
foreach (var path in Directory.GetFiles(Path.Combine(root, "src/Osc508"), "*.cs").Order(StringComparer.Ordinal))
{
    var tree = CSharpSyntaxTree.ParseText(File.ReadAllText(path), new CSharpParseOptions(LanguageVersion.Latest, DocumentationMode.Parse));
    foreach (var type in tree.GetRoot().DescendantNodes().OfType<BaseTypeDeclarationSyntax>().Where(t => t.Parent is not TypeDeclarationSyntax && Public(t)))
        Add(type, Path.GetRelativePath(root, path));
}
Console.WriteLine(found.ToJsonString(new JsonSerializerOptions { WriteIndented = true, Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping }));

static bool Public(MemberDeclarationSyntax m) => m.Modifiers.Any(SyntaxKind.PublicKeyword) && !m.Modifiers.Any(SyntaxKind.OverrideKeyword);

void Add(BaseTypeDeclarationSyntax type, string file)
{
    var name = type.Identifier.Text;
    var doc = Doc(type);
    if (type is EnumDeclarationSyntax e)
    {
        var values = e.Members.Select(m => Member(m.Identifier.Text, m.Identifier.Text, Text(Doc(m)))).ToArray();
        Item(name, "enum", $"{Head(type)}\n{{\n{string.Concat(e.Members.Select(m => $"    {m.Identifier.Text},\n"))}}}", Text(doc), type, file, null, values);
        return;
    }
    var open = ((TypeDeclarationSyntax)type).Members.Where(Public).ToList();
    var parameters = ((TypeDeclarationSyntax)type).ParameterList;
    // The client's own properties are only for reading, so they get a page each, as its methods do. What's set on it is a field.
    var fields = open.OfType<PropertyDeclarationSyntax>().Where(p => name != "Client" || p.AccessorList?.Accessors.Any(a => a.IsKind(SyntaxKind.SetAccessorDeclaration)) == true).ToList();
    var members = fields.Select(p => Member(p.Identifier.Text, Signature(p), Text(Doc(p)))).ToList();
    // A record's parameters are properties too.
    if (type is RecordDeclarationSyntax && parameters is not null)
        members.InsertRange(0, parameters.Parameters.Select(p => Member(p.Identifier.Text, $"{p.Type} {p.Identifier.Text}", Param(doc, p.Identifier.Text))));
    var head = Head(type) + (name == "Client" ? "" : parameters?.NormalizeWhitespace().ToString()) + (name == "Client" ? type.BaseList?.NormalizeWhitespace().ToFullString().Insert(0, " ") : "");
    var body = name == "Client" || fields.Count == 0 ? "" : $"\n{{\n{string.Concat(fields.Select(p => $"    {Signature(p)}\n"))}}}";
    Item(name, "class", head + body, Text(doc), type, file, null, [.. members]);
    if (name == "Client")
        Item($"new {name}", "constructor", $"new {name}{parameters!.NormalizeWhitespace()}", Parameters(doc), type, file, name);
    foreach (var p in open.OfType<PropertyDeclarationSyntax>().Except(fields))
        Item($"{name}.{p.Identifier.Text}", "property", Signature(p), Text(Doc(p)), p, file, name);
    // Overloads share a page, which has the first one's text.
    foreach (var overloads in open.OfType<MethodDeclarationSyntax>().GroupBy(m => m.Identifier.Text))
    {
        var first = Doc(overloads.First());
        var text = string.Join("\n\n", new[] { Text(first), Parameters(first), Returns(first) }.Where(t => t != ""));
        Item($"{name}.{overloads.Key}", "method", string.Join("\n", overloads.Select(Signature)), text, overloads.First(), file, name);
    }
}

void Item(string name, string kind, string sig, string doc, SyntaxNode at, string file, string? owner = null, JsonNode[]? members = null)
{
    var identifier = at switch { BaseTypeDeclarationSyntax t => t.Identifier, MethodDeclarationSyntax m => m.Identifier, PropertyDeclarationSyntax p => p.Identifier, _ => throw new InvalidOperationException() };
    var item = new JsonObject { ["name"] = name, ["kind"] = kind, ["sig"] = sig, ["doc"] = doc, ["file"] = file, ["line"] = identifier.GetLocation().GetLineSpan().StartLinePosition.Line + 1 };
    if (owner is not null)
        item["owner"] = owner;
    if (members is not null)
        item["members"] = new JsonArray(members);
    found.Add((JsonNode)item);
}

static JsonNode Member(string name, string sig, string doc) => new JsonObject { ["name"] = name, ["sig"] = sig, ["doc"] = doc };

static string Head(BaseTypeDeclarationSyntax type)
{
    var keyword = type switch { EnumDeclarationSyntax => "enum", RecordDeclarationSyntax r => r.ClassOrStructKeyword.IsKind(SyntaxKind.StructKeyword) ? "record struct" : "record", TypeDeclarationSyntax t => t.Keyword.Text, _ => "" };
    return $"{type.Modifiers} {keyword} {type.Identifier.Text}";
}

// The declaration without comments, attributes, values or bodies.
static string Signature(MemberDeclarationSyntax member)
{
    var none = default(SyntaxToken);
    SyntaxNode plain = member switch
    {
        MethodDeclarationSyntax m => m.WithAttributeLists([]).WithBody(null).WithExpressionBody(null).WithSemicolonToken(none).WithoutTrivia(),
        PropertyDeclarationSyntax p => p.WithAttributeLists([]).WithInitializer(null).WithExpressionBody(null).WithSemicolonToken(none).WithAccessorList(null).WithoutTrivia(),
        _ => throw new InvalidOperationException(),
    };
    var text = plain.NormalizeWhitespace().ToString();
    if (member is not PropertyDeclarationSyntax property)
        return text;
    var accessors = property.AccessorList?.Accessors.Where(a => a.Modifiers.Count == 0).Select(a => $"{a.Keyword.Text};") ?? ["get;"];
    return $"{text} {{ {string.Join(" ", accessors)} }}";
}

static XElement Doc(SyntaxNode node)
{
    var lines = node.GetLeadingTrivia().ToFullString().Split('\n').Select(l => l.Trim()).Where(l => l.StartsWith("///")).Select(l => Regex.Replace(l, "^/// ?", ""));
    return XElement.Parse($"<doc>{string.Join("\n", lines)}</doc>", LoadOptions.PreserveWhitespace);
}

static string Text(XElement doc) => string.Join("\n\n", new[] { doc.Element("summary"), doc.Element("remarks") }.OfType<XElement>().Select(Markdown).Where(t => t != ""));

static string Param(XElement doc, string name) => doc.Elements("param").Where(p => p.Attribute("name")!.Value == name).Select(Markdown).FirstOrDefault() ?? "";

static string Parameters(XElement doc) =>
    doc.Element("param") is null ? "" : "## Parameters\n\n" + string.Join("\n", doc.Elements("param").Select(p => $"- `{p.Attribute("name")!.Value}`: {Regex.Replace(Markdown(p), @"\s+", " ")}"));

static string Returns(XElement doc) => doc.Element("returns") is { } returns ? $"## Returns\n\n{Markdown(returns)}" : "";

// `Name` becomes a link later, if it's something with a page.
static string Markdown(XElement element) => string.Concat(element.Nodes().Select(node => node switch
{
    XText text => text.Value,
    XElement { Name.LocalName: "see" } see when see.Attribute("cref") is { } to => $"`{Regex.Replace(to.Value, @"\(.*\)$", "")}`",
    XElement { Name.LocalName: "see" } see => $"`{see.Attribute("langword")!.Value}`",
    XElement { Name.LocalName: "c" } code => $"`{code.Value}`",
    XElement { Name.LocalName: "code" } block => $"\n```text\n{block.Value.Trim('\n')}\n```\n\n",
    var other => throw new InvalidOperationException($"No Markdown for {other}"),
})).Trim();
