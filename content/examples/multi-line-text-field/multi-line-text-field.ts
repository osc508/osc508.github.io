import { Client, type Action, type Tree } from "osc508"

const left = 13 // where the field starts
const width = 40 // of the field
const height = 4

let focus = "description"
let value = ""
let caret = 0 // in the field
let status = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "group",
      label: "New commit",
      children: [
        {
          key: "description",
          role: "textbox",
          label: "Description",
          multiline: true,
          placeholder: "Optional",
          value,
          selection: focus === "description" ? { anchor: caret, focus: caret } : undefined,
          actions: ["focus"],
          bounds: { col: left, row: 0, cols: width, rows: height },
        },
        {
          key: "commit",
          role: "button",
          label: "Commit",
          actions: ["click"],
          bounds: { col: left, row: 5, cols: 10, rows: 1 },
        },
        { key: "status", role: "status", value: status },
      ],
    },
    focus,
  }
}

function draw() {
  write("\x1b[?25l\x1b[H\x1b[J")
  drawAt(0, 0, "Description:")
  const lines = value.split("\n")
  for (let i = 0; i < height; i++) {
    drawAt(left, i, `\x1b[4m${(lines[i] ?? "").padEnd(width)}\x1b[0m`)
  }
  if (!value) drawAt(left, 0, "\x1b[2;4mOptional\x1b[0m")
  const style = focus === "commit" ? "\x1b[7m" : ""
  drawAt(left, 5, `${style}[ Commit ]\x1b[0m`)
  drawAt(left, 7, status)
  if (focus === "description") {
    const { line, col } = position()
    drawAt(left + col, line, "\x1b[?25h") // shows the cursor
  }
  if (client.wanted) client.publish(describe())
}

function drawAt(col: number, row: number, text: string) {
  write(`\x1b[${row + 1};${col + 1}H${text}`)
}

// The line that the caret is on, and how far along it.
function position() {
  const before = value.slice(0, caret).split("\n")
  return { line: before.length - 1, col: before[before.length - 1].length }
}

function moveTo(key: string) {
  focus = key
  caret = value.length
}

function moveLine(step: number) {
  const lines = value.split("\n")
  const { line, col } = position()
  const next = lines[line + step]
  if (next === undefined) return
  const above = lines.slice(0, line + step)
  const start = above.reduce((sum, other) => sum + other.length + 1, 0)
  caret = start + Math.min(col, next.length)
}

function edit(text: string, newCaret: number) {
  const lines = text.split("\n")
  if (lines.length > height || lines.some((line) => line.length >= width)) return
  value = text
  caret = newCaret
  status = ""
}

function commit() {
  // A real program would run Git.
  status = `Committed ${value ? "with" : "without"} a description`
  value = ""
  caret = 0
}

function press(key: string) {
  if (key === "\t" || key === "\x1b[Z") {
    moveTo(focus === "commit" ? "description" : "commit") // Tab and Shift+Tab
  } else if (focus === "commit") {
    if (key === " " || key === "\r") commit() // Space and Enter
  } else if (key === "\x1b[D") {
    caret = Math.max(caret - 1, 0) // Left
  } else if (key === "\x1b[C") {
    caret = Math.min(caret + 1, value.length) // Right
  } else if (key === "\x1b[A") {
    moveLine(-1) // Up
  } else if (key === "\x1b[B") {
    moveLine(1) // Down
  } else if (key === "\r") {
    edit(`${value.slice(0, caret)}\n${value.slice(caret)}`, caret + 1) // Enter
  } else if (key === "\x7f" && caret > 0) {
    edit(value.slice(0, caret - 1) + value.slice(caret), caret - 1) // Backspace
  } else if (/^[ -~]$/.test(key)) {
    edit(value.slice(0, caret) + key + value.slice(caret), caret + 1)
  }
}

function onAction(action: Action) {
  if (action.name === "focus") moveTo(action.key)
  else commit()
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "commit", write, onAction })

process.stdin.setRawMode(true)
process.stdin.setEncoding("utf8")
write("\x1b[?1049h") // the alternate screen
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
    for (const key of data.startsWith("\x1b") ? [data] : data) press(key)
  }
  draw()
})
