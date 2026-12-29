// The interactive demo's tree in words, for the landing page: as the lines of a tree, and as what a screen reader would say.

// The lines that the site writes trees in, from the nodes that the terminal has. Only an option has its description, because
// speech() says those. The other descriptions are hints about keys, which it leaves out.
export function lines(terminal, id = terminal.root, depth = 0) {
  const { role, label, value, description, checked, selected, children = [] } = terminal.nodes.get(id);
  const states = [
    ...(value ? [`value "${value}"`] : []),
    ...(checked === undefined ? [] : [checked ? "checked" : "not checked"]),
    ...(selected ? ["selected"] : []),
  ];
  return [{ id, depth, role, label, states, description: role === "option" ? description : undefined }, ...children.flatMap((child) => lines(terminal, child, depth + 1))];
}

// What a screen reader would notice.
export function look(terminal) {
  const nodes = [...terminal.nodes.values()];
  return {
    focus: terminal.nodes.get(terminal.focus),
    list: nodes.find(({ role }) => role === "listbox"),
    status: nodes.find(({ role }) => role === "status").value ?? "",
  };
}

const state = ({ checked }) => (checked ? "checked" : "not checked");
const element = ({ role, label, value, description, checked, pos, size }) => (role === "option"
  ? [label, state({ checked }), description, `${pos} of ${size}`]
  : [label, role === "textbox" ? "edit text" : "list", value]).filter(Boolean).join(", ");

// The words for going from one look to the next, or nothing if there's no news. Each screen reader has its own wording and order.
export function speech(before, now) {
  const words = [];
  if (now.status && now.status !== before?.status) words.push(now.status);
  if (now.focus.id !== before?.focus.id) {
    if (now.focus.role === "option" && before?.focus.role !== "option") words.push(`${now.list.label}, list`);
    words.push(element(now.focus));
  } else if (now.focus.checked !== before.focus.checked) words.push(state(now.focus));
  else if (now.focus.role === "textbox" && now.focus.value !== before.focus.value) words.push(typed(before.focus.value ?? "", now.focus.value ?? ""));
  return words.join(". ");
}

// The text that was added, or else the text that was removed.
function typed(before, now) {
  const [short, long] = [[...before], [...now]].sort((a, b) => a.length - b.length);
  let start = 0;
  while (start < short.length && short[start] === long[start]) start++;
  const text = long.slice(start, start + Math.max(1, long.length - short.length)).join("");
  return text === " " ? "space" : text;
}
