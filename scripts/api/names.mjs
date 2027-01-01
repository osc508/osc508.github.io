// What each language calls the same thing, so that switching language stays on it.
export const LANGS = { rust: "Rust", go: "Go", typescript: "TypeScript", python: "Python", dotnet: ".NET", java: "Java", ruby: "Ruby", c: "C" };
export const EXT = { rust: "rs", go: "go", typescript: "ts", python: "py", dotnet: "cs", java: "java", ruby: "rb", c: "c" };
// What the code is marked as, if it isn't the same.
export const code = (lang) => (lang === "dotnet" ? "csharp" : lang);
const SAME = {
  c: { osc508_tree: "type.tree", osc508_element: "type.element", osc508_error: "type.error", osc508_role: "type.role", osc508_actions: "type.actionname",
       osc508_action: "type.action", osc508_options: "type.options", osc508_live: "type.live", osc508_priority: "type.priority", osc508_presentation: "type.presentation", osc508_state: "type.state", osc508_popup: "type.popup", osc508_orientation: "type.orientation", osc508_custom_action: "type.customaction", osc508_input: "type.input",
       osc508_next_part: "split-text", osc508_code_points: "code-point-offset", osc508_byte_index: "string-index" },
  go: { Errors: "type.error", StateOf: "bool", SelectionFromBytes: "code-point-offset", "Selection.Bytes": "string-index" },
  rust: { "Client::start": "new", "Action::new": "action.new", "Element::new": "element.new", "Selection::from_bytes": "code-point-offset", "Selection::to_bytes": "string-index" },
  typescript: { "new Client": "new", "new TestTerminal": "testterminal.new", "new TreeError": "error.new", TreeError: "type.error" },
  python: { "Client()": "new", "TreeError()": "error.new", TreeError: "type.error" },
  dotnet: { "new Client": "new", "Tree.Format": "format", "Selection.FromIndexes": "code-point-offset", "Selection.ToIndexes": "string-index", TreeError: "type.error", ActionRequest: "type.action" },
  java: { "new Client": "new", "Tree.format": "format", "Selection.fromIndexes": "code-point-offset", "Selection.anchorIndex": "string-index", TreeError: "type.error", ActionRequest: "type.action" },
  ruby: { TreeError: "type.error", action_name: "type.actionname", tree_error_code: "type.treeerrorcode" },
};
const HELPERS = { "bounds.clip": "clip-bounds", "bounds.union": "union-bounds", "element.connectlist": "connect-list", "selection.caret": "caret", "labeltext.oneline": "one-line", "labeltext.split": "split-text" };
export function concept(lang, item) {
  const known = SAME[lang][item.name];
  if (known) return known;
  if (lang === "c") return item.name.toLowerCase().replace(/^osc508_/, "").replace(/_/g, "-");
  // They're methods in most languages, and functions in the others.
  const helper = HELPERS[item.name.toLowerCase().replace(/::|#/, ".").replace(/_/g, "")];
  if (helper) return helper;
  if (item.owner === "Client" || item.kind === "function") return item.name.replace(/^.*(\.|::|#)/, "").replace("?", "").replace(/([a-z])([A-Z])/g, "$1-$2").replace(/_/g, "-").toLowerCase();
  if (item.kind === "constructor") return "new";
  return item.owner ? item.name.toLowerCase() : `type.${item.name.toLowerCase()}`;
}
export const slug = (item) => item.name.replace(/^new (.*)$/, "$1-new").replace("()", "-new").replace(/::|\.|#/, "-").replace("?", "").toLowerCase();
const session = ["new", "start", "feed", "supported", "wanted", "publish", "clear", "announce", "suspend", "resume", "close"];
export function group(item) {
  if (item.file === "src/testing.ts") return "Testing";
  if (item.file === "osc508_curses.h") return "ncurses";
  if (item.owner === "Client" || item.name === "Client" || item.name === "New" || (item.kind === "function" && session.includes(item.concept))) return "Client";
  return item.kind === "function" || item.kind === "macro" ? "Functions" : "Types";
}
