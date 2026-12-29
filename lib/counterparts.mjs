// Where to look in another language when it has nothing by the same name. Each entry is the thing's page there,
// and what to look for on it. An entry without a page is only a note.
const each = (page, names) => Object.fromEntries(Object.entries(names).map(([lang, name]) => [lang, [[page, name]]]));
const fields = { rust: 1, go: 1, typescript: 1, python: 1 };
const on = (page, note, langs = fields) => Object.fromEntries(Object.keys(langs).map((l) => [l, [[page, note]]]));

export const ELSEWHERE = {
  // Rust makes and starts a client in one call.
  start: { rust: [["new"]] },
  close: { rust: [[null, "drop the client"]] },
  "drain-actions": { ...each("type.options", { go: "`OnAction`", typescript: "`onAction`", c: "`on_action`" }), python: [["new", "`on_action`"]] },
  "set-waker": { ...each("type.options", { go: "`OnDemand`", typescript: "`onDemand`", c: "`on_demand`" }), python: [["new", "`on_demand`"]] },
  "type.options": { rust: [["set-waker"], ["drain-actions"]], python: [["new"]] },
  "type.bounds": { rust: [["type.element", "`bounds`"]], c: [["set-bounds"]] },
  "type.selection": { c: [["set-selection"]] },
  "type.region": { c: [["type.tree", "`region_rows` and `region_cursor`"]] },
  "type.presentation": { c: [["type.tree", "`supplement`"]] },
  "type.priority": { c: [["announce", "`assertive`"]] },
  "type.state": { rust: [["type.checked"]] },
  // Rust keeps an action's value in its kind. The others have fields for it beside the name.
  "type.actionkind": Object.fromEntries(["go", "typescript", "python", "c"].map((l) => [l, [["type.action"]]])),
  "type.checked": { go: [["type.state"]], c: [["type.state"]] },
  "set-bounds": { ...on("type.bounds"), rust: [["type.element", "`bounds`"]] },
  "set-selection": on("type.selection"),
  "set-number": { ...on("type.element", "`num`, `min` and `max`"), go: [["type.element", "`Num`, `Min` and `Max`"]] },
  "set-step": { ...on("type.element", "`step`"), go: [["type.element", "`Step`"]] },
  "set-cell": { ...on("type.element", "`row` and `col`"), go: [["type.element", "`Row` and `Col`"]] },
  "tree-new": on("type.tree"),
  add: { ...on("type.element", "`children`"), go: [["type.element", "`Children`"]] },
};
