import { Client, type Element, type Tree } from "osc508"

const files = [
  "app.ts", "config.ts", "login.css", "login.test.ts", "login.ts",
  "package.json", "README.md", "tsconfig.json",
]

let text = ""
let caret = 0
let isOpen = false
let current = 0 // the option that Enter chooses
let inList = false // whether the user has moved to it with the arrow keys

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const shown = options()
  const active = shown[current]

  const children: Element[] = [
    {
      key: "file",
      role: "combobox",
      label: "File",
      value: text,
      selection: { anchor: caret, focus: caret },
      expanded: shown.length > 0,
      controls: shown.length > 0 ? ["options"] : [],
      activeDescendant: active,
      bounds: { col: 6, row: 0, cols: 20, rows: 1 },
    },
    { key: "status", role: "status", value: status() },
  ]
  if (shown.length > 0) {
    children.push({
      key: "options",
      role: "listbox",
      label: "File",
      children: shown.map((file, i) => ({
        key: file,
        role: "option",
        label: file,
        selected: file === active,
        pos: i + 1,
        size: shown.length,
        actions: ["click"],
        bounds: { col: 0, row: i + 2, cols: 27, rows: 1 },
      })),
    })
  }

  return {
    root: { key: "root", role: "group", label: "File finder", children },
    focus: inList ? active : "file",
  }
}

function options(): string[] {
  if (!isOpen) return []
  const typed = text.toLowerCase()
  return files.filter((file) => file.toLowerCase().startsWith(typed))
}

function status(): string {
  const count = options().length
  if (!isOpen) return ""
  return count === 0 ? "No matches" : count === 1 ? "1 match" : `${count} matches`
}

function draw() {
  const lines = [`File: ${text}`, status()]
  options().forEach((file, i) => {
    lines.push(i === current ? `\x1b[7m> ${file}\x1b[0m` : `  ${file}`)
  })
  process.stdout.write(`\x1b[H\x1b[J${lines.join("\r\n")}\x1b[1;${7 + caret}H`)
  if (client.wanted) client.publish(describe())
}

function choose(file: string) {
  text = file
  caret = file.length
  isOpen = false
  inList = false
}

function move(step: number) {
  if (options().length === 0) {
    isOpen = true
    current = step === 1 ? -1 : 0
  }
  const count = options().length
  if (count > 0) {
    current = (current + step + count) % count
    inList = true
  }
}

function edit(newText: string, newCaret: number) {
  text = newText
  caret = newCaret
  isOpen = newText !== ""
  current = 0
}

function press(key: string) {
  if (key === "\x1b[B") return move(1) // Down
  if (key === "\x1b[A") return move(-1) // Up

  inList = false // every other key goes back to the field
  const active = options()[current]
  if (key === "\r") {
    // Enter
    if (active) choose(active)
  } else if (key === "\x1b") {
    // Escape
    if (active) isOpen = false
    else edit("", 0)
  } else if (key === "\x1b[D") {
    caret = Math.max(caret - 1, 0) // Left
  } else if (key === "\x1b[C") {
    caret = Math.min(caret + 1, text.length) // Right
  } else if (key === "\x7f") {
    // Backspace
    if (caret > 0) edit(text.slice(0, caret - 1) + text.slice(caret), caret - 1)
  } else if (/^[ -~]$/.test(key)) {
    edit(text.slice(0, caret) + key + text.slice(caret), caret + 1)
  }
}

const client = new Client({
  name: "file",
  write: (data) => process.stdout.write(data),
  onAction: (action) => choose(action.key),
})

process.stdin.setRawMode(true)
process.stdin.setEncoding("utf8")
process.stdout.write("\x1b[?1049h") // the alternate screen
client.start()
draw()

let closing = false
process.stdin.on("data", async (data: string) => {
  const isMessage = client.feed(data) // a message from the terminal
  if (closing) return
  if (!isMessage) {
    if (data.includes("\x03")) {
      // Ctrl+C
      closing = true
      await client.close()
      process.stdout.write("\x1b[?1049l")
      process.exit()
    }
    for (const key of data.startsWith("\x1b") ? [data] : data) press(key)
  }
  draw()
})
