import { Client, type Action, type Tree } from "osc508"

const left = 9 // where the field starts
const width = 40 // of the field

let focus = "summary"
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
          key: "summary",
          role: "textbox",
          label: "Summary",
          value,
          selection: focus === "summary" ? { anchor: caret, focus: caret } : undefined,
          actions: ["focus"],
          bounds: { col: left, row: 0, cols: width, rows: 1 },
        },
        {
          key: "commit",
          role: "button",
          label: "Commit",
          actions: ["click"],
          bounds: { col: left, row: 2, cols: 10, rows: 1 },
        },
        { key: "status", role: "status", value: status },
      ],
    },
    focus,
  }
}

function draw() {
  write("\x1b[?25l\x1b[H\x1b[J")
  drawAt(0, 0, "Summary:")
  drawAt(left, 0, `\x1b[4m${value.padEnd(width)}\x1b[0m`)
  const style = focus === "commit" ? "\x1b[7m" : ""
  drawAt(left, 2, `${style}[ Commit ]\x1b[0m`)
  drawAt(left, 4, status)
  if (focus === "summary") drawAt(left + caret, 0, "\x1b[?25h") // shows the cursor
  if (client.wanted) client.publish(describe())
}

function drawAt(col: number, row: number, text: string) {
  write(`\x1b[${row + 1};${col + 1}H${text}`)
}

function moveTo(key: string) {
  focus = key
  caret = value.length
}

function edit(text: string, newCaret: number) {
  if (text.length >= width) return
  value = text
  caret = newCaret
  status = ""
}

function commit() {
  if (value) {
    // A real program would run Git.
    status = `Committed: ${value}`
    value = ""
    caret = 0
  } else {
    status = "Enter a summary first"
  }
}

function press(key: string) {
  if (key === "\t" || key === "\x1b[Z") {
    moveTo(focus === "commit" ? "summary" : "commit") // Tab and Shift+Tab
  } else if (focus === "commit") {
    if (key === " " || key === "\r") commit() // Space and Enter
  } else if (key === "\x1b[D") {
    caret = Math.max(caret - 1, 0) // Left
  } else if (key === "\x1b[C") {
    caret = Math.min(caret + 1, value.length) // Right
  } else if (key === "\r") {
    commit() // Enter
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
