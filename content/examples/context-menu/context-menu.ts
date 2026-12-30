import { Client, type Action, type Element, type Tree } from "osc508"

const files = ["app.ts", "login.ts", "menu.ts"]
// Each item in the menu, with a key that chooses it and what the status says then.
const items = [
  { label: "Open", key: "o", done: "Opened" },
  { label: "Stage", key: "s", done: "Staged" },
  { label: "Discard", key: "d", done: "Discarded" },
]
const hint = "Press m for a menu"

let file = 0 // the current one
let item = -1 // the current one in the menu, or -1 when it's closed
let status = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const children: Element[] = [
    {
      key: "files",
      role: "listbox",
      label: "Files",
      description: hint,
      children: files.map((name, i) => ({
        key: name,
        role: "option",
        label: name,
        selected: i === file,
        pos: i + 1,
        size: files.length,
        actions: ["focus", "show_context_menu"],
        bounds: { col: 0, row: i + 1, cols: 24, rows: 1 },
      })),
    },
  ]
  if (item >= 0) {
    children.push({
      key: "menu",
      role: "menu",
      label: "Actions",
      actions: ["dismiss"],
      bounds: { col: 6, row: file + 2, cols: 15, rows: items.length + 2 },
      children: items.map(({ label, key }, i) => ({
        key: label,
        role: "menuitem",
        label,
        description: key,
        pos: i + 1,
        size: items.length,
        actions: ["click"],
        bounds: { col: 7, row: file + i + 3, cols: 13, rows: 1 },
      })),
    })
  }
  children.push({ key: "status", role: "status", value: status })
  return {
    root: { key: "root", role: "group", label: "Changes", children },
    focus: item >= 0 ? items[item].label : files[file],
  }
}

function draw() {
  write("\x1b[H\x1b[J┌─ Files ──────────────┐\r\n")
  files.forEach((name, i) => {
    write(`│ ${i === file ? ">" : " "} ${name.padEnd(18)} │\r\n`)
  })
  write("└──────────────────────┘\r\n")
  write(`${hint}\r\n${status}`)
  if (item >= 0) {
    drawAt(6, file + 2, "┌─────────────┐")
    items.forEach(({ label, key }, i) => {
      const style = i === item ? "\x1b[7m" : ""
      const text = ` ${label.padEnd(10)}${key} `
      drawAt(6, file + i + 3, `│${style}${text}\x1b[0m│`)
    })
    drawAt(6, file + items.length + 3, "└─────────────┘")
  }
  // Leaves the terminal's own cursor on the current item, although it's hidden.
  if (item >= 0) drawAt(8, file + item + 3, "")
  else drawAt(4, file + 1, "")
  if (client.wanted) client.publish(describe())
}

function drawAt(col: number, row: number, text: string) {
  write(`\x1b[${row + 1};${col + 1}H${text}`)
}

function move(step: number) {
  if (item >= 0) item = (item + step + items.length) % items.length
  else file = Math.max(0, Math.min(file + step, files.length - 1))
}

function openMenu() {
  item = 0
  status = ""
}

function choose(index: number) {
  status = `${items[index].done} ${files[file]}`
  item = -1 // closes the menu, which moves the focus back to the file
}

function onKey(key: string) {
  if (key === "\x1b[A") move(-1) // Up
  else if (key === "\x1b[B") move(1) // Down
  else if (item < 0) {
    if (key === "m") openMenu()
  } else if (key === "\x1b") item = -1 // Escape
  else if (key === "\r") choose(item) // Enter
  else {
    const index = items.findIndex((item) => item.key === key)
    if (index >= 0) choose(index)
  }
}

function onAction(action: Action) {
  if (action.name === "dismiss") {
    item = -1
  } else if (action.name === "click") {
    choose(items.findIndex(({ label }) => label === action.key))
  } else {
    file = files.indexOf(action.key)
    if (action.name === "show_context_menu") openMenu()
    else item = -1
  }
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "changes", write, onAction })

process.stdin.setRawMode(true)
process.stdin.setEncoding("utf8")
write("\x1b[?1049h\x1b[?25l") // the alternate screen, without a cursor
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
      write("\x1b[?25h\x1b[?1049l")
      process.exit()
    }
    onKey(data)
  }
  draw()
})
