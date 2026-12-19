// The landing page demo. It builds the same payloads as the spec's worked
// example (section 16), so if the wire format changes, change it here too.
const items = ["cargo build --release", "cargo test", "cargo fmt"];
const FIRST_ID = 5;
const WIDTH = 38;
const $ = (id) => document.getElementById(id);
const listbox = $("demo-list");

let selected = 0;
let seq = 1;
let running = false;
let wire = [];

const on = () => document.querySelector("[name=mode]:checked").value === "on";

const option = (i) => ({
  id: FIRST_ID + i,
  role: "option",
  label: items[i],
  ...(i === selected ? { selected: true } : {}),
  pos: i + 1,
  size: items.length,
  actions: ["click", "focus"],
});

const fullTree = () => ({
  full: true, seq, root: 1, focus: FIRST_ID + selected, name: "atuin",
  nodes: [
    { id: 1, role: "group", label: "Search history", children: [2, 3, 4] },
    { id: 2, role: "searchbox", label: "Search", value: "cargo", actions: ["focus", "set_value"] },
    { id: 3, role: "status", value: "3 results", live: "polite" },
    { id: 4, role: "listbox", label: "Results", children: [5, 6, 7] },
    ...items.map((_, i) => option(i)),
  ],
});

function update(payload) {
  const json = JSON.stringify(payload);
  const base64 = btoa(json).replace(/=+$/, "");
  return `→ ESC ] 508 ; t=update ; ${base64.slice(0, 16)}… ESC \\     ${base64.length} characters of base64\n\n${json}`;
}

const screenRows = () => [
  "┌ Search history " + "─".repeat(WIDTH - 16) + "┐",
  "│ > cargo" + "3 results │".padStart(WIDTH - 7),
  "├" + "─".repeat(WIDTH) + "┤",
  ...items.map((t, i) => "│" + `${i === selected ? " ▸ " : "   "}${t}`.padEnd(WIDTH) + "│"),
  "└" + "─".repeat(WIDTH) + "┘",
];

function treeItem(node, text, children = []) {
  const li = document.createElement("li");
  const span = li.appendChild(document.createElement("span"));
  span.textContent = text;
  if (node === FIRST_ID + selected) span.className = "on";
  if (children.length) li.appendChild(document.createElement("ul")).append(...children);
  return li;
}

function render() {
  const live = on();
  [...listbox.children].forEach((row, i) => {
    row.setAttribute("aria-selected", i === selected);
    row.querySelector(".fill").textContent = `${i === selected ? " ▸ " : "   "}${items[i]}`.padEnd(WIDTH);
  });
  listbox.setAttribute("aria-activedescendant", `demo-${selected}`);
  $("demo-search").hidden = running;
  $("demo-run").hidden = !running;
  $("demo-run").textContent = `$ ${items[selected]}\n`;
  $("demo-up").disabled = $("demo-down").disabled = running;
  $("demo-act").textContent = running ? "Search again" : live ? "Activate it as an agent" : "Press Enter";

  const said = $("demo-said");
  said.classList.toggle("raw", !live && !running);
  const row = screenRows()[3 + selected];
  said.textContent = running
    ? items[selected]
    : live
      ? `${items[selected]}, ${selected + 1} of ${items.length}`
      : `vertical line, black right-pointing small triangle, ${items[selected]}, ${row.length - items[selected].length - 5} spaces, vertical line`;

  const tree = $("demo-tree");
  if (running) {
    tree.replaceChildren(treeItem(0, live ? "No tree. Back to plain terminal output." : "Plain terminal output."));
  } else if (live) {
    tree.replaceChildren(
      treeItem(1, 'group "Search history"', [
        treeItem(2, 'searchbox "Search" = "cargo"'),
        treeItem(3, 'status "3 results"'),
        treeItem(4, 'listbox "Results"', items.map((t, i) =>
          treeItem(FIRST_ID + i, `option "${t}"${i === selected ? " selected" : ""}`))),
      ]),
    );
  } else {
    const li = document.createElement("li");
    li.appendChild(document.createElement("pre")).textContent = screenRows().join("\n");
    tree.replaceChildren(li);
  }

  $("demo-wire-note").hidden = !live || running;
  $("demo-wire").textContent = live ? wire.join("\n") : "Only the cells. Nothing here says what they mean.";
}

function select(i, announce) {
  if (running || i < 0 || i >= items.length || i === selected) return;
  const before = selected;
  selected = i;
  seq += 1;
  const changed = [before, i].sort((a, b) => a - b).map(option);
  wire = [update({ seq, focus: FIRST_ID + i, nodes: changed })];
  render();
  // Arrow keys in the list are already announced by the list itself.
  if (announce) $("demo-status").textContent = $("demo-said").textContent;
}

function activate() {
  if (running) {
    running = false;
    selected = 0;
    seq = 1;
    wire = [update(fullTree())];
    $("demo-status").textContent = "Search is open again.";
  } else {
    running = true;
    wire = [
      ...(on() ? [`← ESC [ ? 508 ; 4 ; 0 ; ${FIRST_ID + selected} ; 1 y     click node ${FIRST_ID + selected}`] : []),
      "→ ESC [ ? 2508 l                  disable: the terminal drops the tree",
    ];
    $("demo-status").textContent = `Ran ${items[selected]}.`;
  }
  render();
}

listbox.addEventListener("keydown", (e) => {
  const to = { ArrowDown: selected + 1, ArrowUp: selected - 1, Home: 0, End: items.length - 1 }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  select(to);
});
[...listbox.children].forEach((row, i) => row.addEventListener("click", () => select(i)));
$("demo-up").addEventListener("click", () => select(selected - 1, true));
$("demo-down").addEventListener("click", () => select(selected + 1, true));
$("demo-act").addEventListener("click", activate);
document.querySelectorAll("[name=mode]").forEach((r) => r.addEventListener("change", render));

wire = [update(fullTree())];
document.querySelectorAll(".needs-js").forEach((el) => (el.hidden = false));
render();
