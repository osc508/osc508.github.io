// The session key, which the program repeats in every message. It's always the same here, so that the page the server
// makes matches the one in the browser. A real terminal must choose a new random one for each session.
const key = [12345, 54321, 33333];

// The terminal in the interactive demo of the spec. It answers the program, and keeps the tree that the program sends.
// It only does what the demo needs: the program is on the same page, so nothing gets lost or has to be rejected.
export class Terminal {
  // What it wants to send to the program.
  replies = [];
  // The last update: its sequences, and the JSON they add up to.
  update = undefined;
  nodes = new Map();
  root = undefined;
  focus = undefined;
  #chunks = [];

  // Takes what the program writes.
  write(data) {
    for (const [sequence, params, payload] of data.matchAll(/\x1b\[[\x20-\x3f]*[\x40-\x7e]|\x1b\]508;([^;]*);([^\x1b]*)\x1b\\/g)) {
      if (sequence === "\x1b[?2508$p") this.replies.push("\x1b[?2508;2$y");
      else if (sequence === "\x1b[c") this.replies.push("\x1b[?62c");
      else if (sequence.startsWith("\x1b[?2508h")) {
        // Numeric actions and bounds, the session key, and then a demand for the tree.
        this.replies.push(`\x1b[?508;1;1;4;1024;10000;5;${key.join(";")}y`, "\x1b[?508;2y");
      } else if (params?.startsWith("t=update") && params.endsWith(`:k=${key.join(".")}`)) this.#receive(params, payload);
    }
  }

  // Sends the program everything there is to send, including what it leads to.
  answer(program) {
    while (this.replies.length > 0) program.input(this.replies.shift());
  }

  demand() {
    this.replies.push("\x1b[?508;2y");
  }

  act(id, action) {
    this.replies.push(`\x1b[?508;4;${id >>> 16};${id & 0xffff};${{ click: 1, focus: 2 }[action]}y`);
  }

  #receive(params, payload) {
    this.#chunks.push({ params, payload });
    if (/(^|:)m=1(:|$)/.test(params)) return;
    const chunks = this.#chunks;
    this.#chunks = [];
    const bytes = Uint8Array.from(atob(chunks.map((chunk) => chunk.payload).join("")), (c) => c.charCodeAt(0));
    const json = JSON.parse(new TextDecoder().decode(bytes));
    this.update = { chunks, json };
    if (json.full) this.nodes = new Map();
    for (const node of json.nodes ?? []) this.nodes.set(node.id, node);
    this.root = json.root ?? this.root;
    this.focus = json.focus ?? this.focus;
  }
}

// JSON with a field to a line, except that lists of numbers and small objects stay on one.
export function pretty(value, indent = "") {
  const flat = (item) => typeof item !== "object" || item === null;
  if (flat(value)) return JSON.stringify(value);
  const list = Array.isArray(value);
  const items = Object.entries(value).map(([name, item]) => [list ? "" : `${JSON.stringify(name)}: `, item]);
  if (indent && items.every(([, item]) => flat(item)) && items.length <= (list ? Infinity : 2)) {
    const line = items.map(([name, item]) => name + JSON.stringify(item)).join(", ");
    return list ? `[${line}]` : `{ ${line} }`;
  }
  const lines = items.map(([name, item]) => `${indent}  ${name}${pretty(item, `${indent}  `)}`).join(",\n");
  return `${list ? "[" : "{"}\n${lines}\n${indent}${list ? "]" : "}"}`;
}
