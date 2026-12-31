import { Client, type Action, type Element, type Role, type Tree } from "osc508"

type Block = { row: number; role: Role; text: string; level?: number; drawing?: string }

// Each part of the document, and the row that it starts on.
const blocks: Block[] = [
  { row: 0, role: "heading", level: 1, text: "Notes" },
  { row: 2, role: "paragraph", text: "Notes keeps your ideas in one place, and\nsyncs them between your devices." },
  { row: 5, role: "heading", level: 2, text: "Install" },
  { row: 7, role: "code", text: "make install\nnotes login" },
  { row: 10, role: "note", text: "Your old notes aren't changed." },
  { row: 12, role: "heading", level: 2, text: "Syncing" },
  { row: 14, role: "paragraph", text: "Notes sync every hour, and you can work\noffline in between." },
  {
    row: 17,
    role: "image",
    text: "A laptop and a phone, both connected to a server",
    drawing: "[Laptop] <--> [Server] <--> [Phone]",
  },
]
const height = 12 // how many rows fit on the screen

let current = 0
let top = 0 // the first block on the screen

// The row after a block.
function end(i: number) {
  return blocks[i].row + blocks[i].text.split("\n").length
}

// The last block that fits on the screen.
function last() {
  return blocks.findLastIndex((_, i) => end(i) - blocks[top].row <= height)
}

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const children = blocks.slice(top, last() + 1).map(({ row, role, text, level }): Element => ({
    key: `row ${row}`,
    role,
    level,
    // Code keeps its line breaks. In other text, they're only there to fit the screen.
    ...(role === "code" ? { value: text } : { label: text.replaceAll("\n", " ") }),
    bounds: { col: 0, row: row - blocks[top].row, cols: 50, rows: text.split("\n").length },
  }))
  return {
    root: {
      key: "document",
      role: "document",
      label: "README.md",
      description: `Lines ${blocks[top].row + 1} to ${end(last())} of ${end(blocks.length - 1)}`,
      actions: ["scroll_up", "scroll_down"],
      bounds: { col: 0, row: 0, cols: 50, rows: height },
      children,
    },
    focus: `row ${blocks[current].row}`,
  }
}

function draw() {
  write("\x1b[H\x1b[J")
  for (let i = top; i <= last(); i++) {
    const { role, text, drawing } = blocks[i]
    const marker = i === current ? ">" : " "
    const style = { heading: "\x1b[1m", code: "\x1b[36m", note: "Note: " }[role as string] ?? ""
    for (const line of (drawing ?? text).split("\n")) {
      write(`${marker} ${style}${line}\x1b[0m\r\n`)
    }
    write("\r\n")
  }
  if (client.wanted) client.publish(describe())
}

// Moves to a block, and scrolls until all of it is on the screen.
function move(to: number) {
  current = Math.max(0, Math.min(to, blocks.length - 1))
  top = Math.min(top, current)
  while (last() < current) top++
}

// Moves to the next or the previous heading, if there is one.
function moveToHeading(step: number) {
  let i = current + step
  while (blocks[i] && blocks[i].role !== "heading") i += step
  if (blocks[i]) move(i)
}

function pageDown() {
  const next = last() + 1
  if (next < blocks.length) top = next
  move(next)
}

function pageUp() {
  const before = Math.max(top - 1, 0)
  top = 0
  while (last() < before) top++
  current = top
}

function onKey(key: string) {
  if (key === "\x1b[A") move(current - 1) // Up
  else if (key === "\x1b[B") move(current + 1) // Down
  else if (key === "\x1b[5~") pageUp() // Page Up
  else if (key === "\x1b[6~") pageDown() // Page Down
  else if (key === "\x1b[H") move(0) // Home
  else if (key === "\x1b[F") move(blocks.length - 1) // End
  else if (key === "h") moveToHeading(1)
  else if (key === "H") moveToHeading(-1)
}

function onAction(action: Action) {
  if (action.name === "scroll_down") pageDown()
  else pageUp()
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "reader", write, onAction })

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
