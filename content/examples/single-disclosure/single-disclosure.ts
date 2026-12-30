import { Client, type Action, type Element, type Tree } from "osc508"

const output = ["24 tests passed", "1 test failed: login redirect"]

let isOpen = false

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const children: Element[] = [
    {
      key: "call",
      role: "button",
      label: "Ran npm test", // without the arrow in front of it
      expanded: isOpen,
      controls: isOpen ? ["output"] : [],
      actions: ["click", isOpen ? "collapse" : "expand"],
      bounds: { col: 0, row: 0, cols: 14, rows: 1 },
    },
  ]
  if (isOpen) {
    children.push({
      key: "output",
      role: "group",
      label: "Output",
      children: output.map((line, i) => ({
        key: line,
        role: "text",
        label: line,
        bounds: { col: 2, row: i + 1, cols: line.length, rows: 1 },
      })),
    })
  }
  return {
    root: { key: "root", role: "group", label: "Coding agent", children },
    focus: "call",
  }
}

function draw() {
  write(`\x1b[H\x1b[J\x1b[7m${isOpen ? "▾" : "▸"} Ran npm test\x1b[0m\r\n`)
  if (isOpen) {
    for (const line of output) write(`  ${line}\r\n`)
  }
  if (client.wanted) client.publish(describe())
}

function toggle() {
  isOpen = !isOpen
}

function onKey(key: string) {
  if (key === " " || key === "\r") toggle() // Space and Enter
}

function onAction(action: Action) {
  if (action.name === "click") toggle()
  else isOpen = action.name === "expand"
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "agent", write, onAction })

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
