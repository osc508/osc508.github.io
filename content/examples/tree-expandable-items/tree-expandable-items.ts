import { Client, type Action, type Element, type Tree } from "osc508"

// Each file and folder's name, and the number of the folder it's in.
const files: [name: string, folder: number | null][] = [
  ["src", null],
  ["components", 0],
  ["button.tsx", 1],
  ["menu.tsx", 1],
  ["app.ts", 0],
  ["login.ts", 0],
  ["tests", null],
  ["login.test.ts", 6],
  ["package.json", null],
  ["README.md", null],
]
const isOpen = new Map([[0, false], [1, false], [6, false]]) // the folders

let current = 0
let status = ""

// The files and folders on the screen, which are the ones in open folders.
function rows(): number[] {
  return [...files.keys()].filter(isShown)
}

function isShown(i: number): boolean {
  const folder = files[i][1]
  return folder === null || (isOpen.get(folder)! && isShown(folder))
}

function level(i: number): number {
  const folder = files[i][1]
  return folder === null ? 1 : level(folder) + 1
}

// Describes what's in a folder. What's in an open folder goes inside its element.
function describeItems(folder: number | null = null): Element[] {
  const inside = [...files.keys()].filter((i) => files[i][1] === folder)
  return inside.map((i, index) => ({
    key: files[i][0],
    role: "treeitem",
    label: files[i][0],
    expanded: isOpen.get(i), // undefined for a file
    selected: i === current,
    level: level(i),
    pos: index + 1,
    size: inside.length,
    actions: isOpen.has(i) ? ["click", isOpen.get(i) ? "collapse" : "expand"] : ["click"],
    bounds: { col: 0, row: rows().indexOf(i) + 1, cols: 26, rows: 1 },
    children: isOpen.get(i) ? describeItems(i) : [],
  }))
}

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "group",
      label: "File explorer",
      children: [
        { key: "files", role: "tree", label: "Files", children: describeItems() },
        { key: "status", role: "status", value: status },
      ],
    },
    focus: files[current][0],
  }
}

function draw() {
  write("\x1b[H\x1b[J┌─ Files ────────────────┐\r\n")
  for (const i of rows()) {
    const marker = i === current ? ">" : " "
    const icon = !isOpen.has(i) ? " " : isOpen.get(i) ? "-" : "+"
    const text = "  ".repeat(level(i) - 1) + `${icon} ${files[i][0]}`
    write(`│ ${marker} ${text.padEnd(20)} │\r\n`)
  }
  write("└────────────────────────┘\r\n")
  write(status)
  if (client.wanted) client.publish(describe())
}

function move(step: number) {
  const shown = rows()
  const to = shown.indexOf(current) + step
  current = shown[Math.max(0, Math.min(to, shown.length - 1))]
}

function right() {
  if (!isOpen.has(current)) return
  if (isOpen.get(current)) move(1) // to the first file in the folder
  else isOpen.set(current, true)
}

function left() {
  if (isOpen.get(current)) isOpen.set(current, false)
  else current = files[current][1] ?? current
}

function enter() {
  if (isOpen.has(current)) isOpen.set(current, !isOpen.get(current))
  else status = `Opened ${files[current][0]}`
}

function onKey(key: string) {
  if (key === "\x1b[A") move(-1) // Up
  else if (key === "\x1b[B") move(1) // Down
  else if (key === "\x1b[C") right() // Right
  else if (key === "\x1b[D") left() // Left
  else if (key === "\x1b[H") move(-files.length) // Home
  else if (key === "\x1b[F") move(files.length) // End
  else if (key === "\r") enter() // Enter
}

function onAction(action: Action) {
  current = files.findIndex(([name]) => name === action.key)
  if (action.name === "click") enter()
  else isOpen.set(current, action.name === "expand")
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "files", write, onAction })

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
