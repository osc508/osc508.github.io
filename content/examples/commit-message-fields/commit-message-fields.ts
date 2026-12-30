import { Client, type Action, type Element, type Tree } from "osc508"

const fields: Record<string, { label: string; row: number; rows: number }> = {
  summary: { label: "Summary", row: 0, rows: 1 },
  description: { label: "Description", row: 2, rows: 4 },
}
const tabOrder = [...Object.keys(fields), "commit"]
const left = 13 // where the fields start
const width = 40 // of a field

let focus = "summary"
let values: Record<string, string> = { summary: "", description: "" }
let caret = 0 // in the field that has the focus
let status = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "group",
      label: "New commit",
      children: [
        ...Object.keys(fields).map(field),
        {
          key: "commit",
          role: "button",
          label: "Commit",
          actions: ["click"],
          bounds: { col: left, row: 7, cols: 10, rows: 1 },
        },
        { key: "status", role: "status", value: status },
      ],
    },
    focus,
  }
}

function field(key: string): Element {
  const { label, row, rows } = fields[key]
  return {
    key,
    role: "textbox",
    label,
    multiline: key === "description",
    placeholder: key === "description" ? "Optional" : undefined,
    value: values[key],
    selection: key === focus ? { anchor: caret, focus: caret } : undefined,
    actions: ["focus"],
    bounds: { col: left, row, cols: width, rows },
  }
}

function draw() {
  write("\x1b[?25l\x1b[H\x1b[J")
  for (const [key, { label, row, rows }] of Object.entries(fields)) {
    drawAt(0, row, `${label}:`)
    const lines = values[key].split("\n")
    for (let i = 0; i < rows; i++) {
      drawAt(left, row + i, `\x1b[4m${(lines[i] ?? "").padEnd(width)}\x1b[0m`)
    }
  }
  if (!values.description) {
    drawAt(left, fields.description.row, "\x1b[2;4mOptional\x1b[0m")
  }
  const style = focus === "commit" ? "\x1b[7m" : ""
  drawAt(left, 7, `${style}[ Commit ]\x1b[0m`)
  drawAt(left, 9, status)
  if (focus in fields) {
    const { line, col } = position()
    drawAt(left + col, fields[focus].row + line, "\x1b[?25h") // shows the cursor
  }
  if (client.wanted) client.publish(describe())
}

function drawAt(col: number, row: number, text: string) {
  write(`\x1b[${row + 1};${col + 1}H${text}`)
}

// The line that the caret is on, and how far along it.
function position() {
  const before = values[focus].slice(0, caret).split("\n")
  return { line: before.length - 1, col: before[before.length - 1].length }
}

function moveTo(key: string) {
  focus = key
  caret = values[key]?.length ?? 0
}

function moveLine(step: number) {
  const lines = values[focus].split("\n")
  const { line, col } = position()
  const next = lines[line + step]
  if (next === undefined) return
  const above = lines.slice(0, line + step)
  const start = above.reduce((sum, other) => sum + other.length + 1, 0)
  caret = start + Math.min(col, next.length)
}

function edit(text: string, newCaret: number) {
  const lines = text.split("\n")
  if (lines.length > fields[focus].rows) return
  if (lines.some((line) => line.length >= width)) return
  values[focus] = text
  caret = newCaret
  status = ""
}

function commit() {
  if (values.summary) {
    // A real program would run Git.
    status = `Committed: ${values.summary}`
    values = { summary: "", description: "" }
    caret = 0
  } else {
    status = "Enter a summary first"
  }
}

function press(key: string) {
  if (key === "\t" || key === "\x1b[Z") {
    const step = key === "\t" ? 1 : tabOrder.length - 1 // Tab and Shift+Tab
    moveTo(tabOrder[(tabOrder.indexOf(focus) + step) % tabOrder.length])
  } else if (focus === "commit") {
    if (key === " " || key === "\r") commit() // Space and Enter
  } else {
    const text = values[focus]
    if (key === "\x1b[D") {
      caret = Math.max(caret - 1, 0) // Left
    } else if (key === "\x1b[C") {
      caret = Math.min(caret + 1, text.length) // Right
    } else if (key === "\x1b[A") {
      moveLine(-1) // Up
    } else if (key === "\x1b[B") {
      moveLine(1) // Down
    } else if (key === "\r" && focus === "summary") {
      commit() // Enter
    } else if (key === "\r") {
      edit(`${text.slice(0, caret)}\n${text.slice(caret)}`, caret + 1)
    } else if (key === "\x7f" && caret > 0) {
      edit(text.slice(0, caret - 1) + text.slice(caret), caret - 1) // Backspace
    } else if (/^[ -~]$/.test(key)) {
      edit(text.slice(0, caret) + key + text.slice(caret), caret + 1)
    }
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
