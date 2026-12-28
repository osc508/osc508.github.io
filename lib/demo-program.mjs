// The program in the interactive demo of the spec: it stages changed files, and commits them with a message.
// It describes itself with the TypeScript library, so what the page shows is what the library really sends.
import { Client, codePointOffset } from "osc508";

const changes = [
  ["README.md", "modified"],
  ["package.json", "modified"],
  ["src/app.ts", "modified"],
  ["src/login.ts", "new file"],
  ["src/theme.ts", "deleted"],
];
const letters = { modified: "M", "new file": "A", deleted: "D" };

export const cols = 44;
const inside = cols - 4;

export class Program {
  files = changes;
  staged = new Set(["package.json"]);
  current = 0;
  writing = false; // whether the keys go to the message, or else to the files
  message = "";
  caret = 0; // an index into the message
  status = "";

  constructor(write) {
    this.client = new Client({ name: "commit", write, onDemand: () => this.publish(), onAction: (action) => this.act(action) });
    this.client.start();
  }

  // Everything the terminal sends.
  input(data) {
    this.client.feed(data);
  }

  // Takes a key, and says whether it did anything with it.
  key(key) {
    if (this.writing) {
      if (key === "Enter") this.commit();
      else if (key === "Escape") this.writing = false;
      else return false;
    } else if (key === "ArrowUp") this.move(this.current - 1);
    else if (key === "ArrowDown") this.move(this.current + 1);
    else if (key === "Home") this.move(0);
    else if (key === "End") this.move(this.files.length - 1);
    else if (key === " ") this.toggle();
    else if (key === "c") this.writing = true;
    else return false;
    this.publish();
    return true;
  }

  edit(message, caret) {
    this.message = message;
    this.caret = caret;
    this.publish();
  }

  act({ key }) {
    this.writing = key === "message";
    if (!this.writing) {
      this.move(this.files.findIndex(([file]) => file === key));
      this.toggle();
    }
    this.publish();
  }

  move(to) {
    this.current = Math.max(0, Math.min(to, this.files.length - 1));
  }

  toggle() {
    const file = this.files[this.current]?.[0];
    if (file && !this.staged.delete(file)) this.staged.add(file);
  }

  commit() {
    const count = this.staged.size;
    if (count === 0) this.status = "Nothing is staged";
    else if (!this.message.trim()) this.status = "The message is empty";
    else {
      this.files = this.files.filter(([file]) => !this.staged.has(file));
      this.staged.clear();
      this.status = `Committed ${count} ${count === 1 ? "file" : "files"}`;
      this.message = "";
      this.caret = 0;
      this.move(this.current);
    }
    // Back to the files, unless it's the message that's missing.
    this.writing = count > 0 && this.status === "The message is empty";
  }

  publish() {
    if (this.client.wanted) this.client.publish(this.describe());
  }

  // What's on the screen, as elements.
  describe() {
    const caret = codePointOffset(this.message, this.caret);
    return {
      root: {
        key: "commit",
        role: "group",
        label: "Commit",
        children: [
          {
            key: "files",
            role: "listbox",
            label: "Changed files",
            description: "Space to stage, C to write a message",
            bounds: { col: 0, row: 0, cols, rows: changes.length + 2 },
            children: this.files.map(([file, change], i) => ({
              key: file,
              role: "option",
              label: file,
              description: change,
              selected: i === this.current,
              checked: this.staged.has(file),
              pos: i + 1,
              size: this.files.length,
              actions: ["click"],
              bounds: { col: 1, row: i + 1, cols: cols - 2, rows: 1 },
            })),
          },
          {
            key: "message",
            role: "textbox",
            label: "Commit message",
            description: "Enter to commit, Escape to go back",
            value: this.message,
            selection: { anchor: caret, focus: caret },
            actions: ["focus"],
            bounds: { col: 1, row: changes.length + 3, cols: cols - 2, rows: 1 },
          },
          { key: "status", role: "status", value: this.status },
        ],
      },
      focus: this.writing ? "message" : (this.files[this.current]?.[0] ?? "files"),
    };
  }

  // What's on the screen, as rows of text. Each piece can have a style.
  draw() {
    const top = (title) => [[`┌─ ${title} ${"─".repeat(cols - title.length - 5)}┐`]];
    const bottom = [[`└${"─".repeat(cols - 2)}┘`]];
    const files = changes.map((_, i) => {
      if (i >= this.files.length) return [[`│${" ".repeat(cols - 2)}│`]];
      const [file, change] = this.files[i];
      const row = ` ${i === this.current ? ">" : " "} [${this.staged.has(file) ? "x" : " "}] ${letters[change]} ${file}`;
      return [["│"], [row.padEnd(cols - 2), i === this.current ? "current" : undefined], ["│"]];
    });
    // The end of the message, or the part around the caret if that's further back.
    const text = [...this.message, " "];
    const caret = codePointOffset(this.message, this.caret);
    const from = Math.max(0, Math.min(caret, text.length - inside));
    const shown = text.slice(from, from + inside);
    const at = caret - from;
    const message = [
      ["│ "],
      [shown.slice(0, at).join("")],
      [shown[at], this.writing ? "caret" : undefined],
      [shown.slice(at + 1).join("") + " ".repeat(inside - shown.length)],
      [" │", "edge"],
    ];
    const keys = this.writing ? "enter commit   esc back" : "↑↓ move   space stage   c write message";
    return [top("Changed files"), ...files, bottom, top("Commit message"), message, bottom, [[` ${this.status}`]], [[` ${keys}`, "dim"]]];
  }
}
