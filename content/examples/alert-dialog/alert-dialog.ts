import { Client, type Action, type Element, type Tree } from "osc508"

let commands = 42
let opened = false
let focus = "open"

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const dialog: Element = {
    key: "dialog",
    role: "alertdialog",
    label: "Clear history?",
    describedBy: ["message"],
    actions: ["dismiss"],
    bounds: { col: 2, row: 4, cols: 30, rows: 5 },
    children: [
      text("message", "You can't undo this.", 4, 5),
      button("cancel", "Cancel", 4, 7),
      button("clear", "Clear", 15, 7),
    ],
  }
  const page: Element[] = [
    text("count", `${commands} commands`, 0, 0),
    button("open", "Clear history", 0, 2),
  ]
  return {
    root: {
      key: "root",
      role: "group",
      label: "History",
      // Only the dialog while it's open, and not what's behind it.
      children: opened ? [dialog] : page,
    },
    focus,
  }
}

function text(key: string, label: string, col: number, row: number): Element {
  return {
    key,
    role: "text",
    label,
    bounds: { col, row, cols: label.length, rows: 1 },
  }
}

function button(key: string, label: string, col: number, row: number): Element {
  return {
    key,
    role: "button",
    label,
    actions: ["click"],
    bounds: { col, row, cols: label.length + 4, rows: 1 },
  }
}

function draw() {
  write(`\x1b[H\x1b[J${commands} commands`)
  drawButton("open", "Clear history", 0, 2)
  if (opened) {
    write("\x1b[5;3H┌─ Clear history? ───────────┐")
    write("\x1b[6;3H│ You can't undo this.       │")
    write("\x1b[7;3H│                            │")
    write("\x1b[8;3H│                            │")
    write("\x1b[9;3H└────────────────────────────┘")
    drawButton("cancel", "Cancel", 4, 7)
    drawButton("clear", "Clear", 15, 7)
  }
  if (client.wanted) client.publish(describe())
}

function drawButton(key: string, label: string, col: number, row: number) {
  const style = key === focus ? "\x1b[7m" : ""
  write(`\x1b[${row + 1};${col + 1}H${style}[ ${label} ]\x1b[0m`)
}

function press(key: string) {
  if (key === "open") {
    opened = true
    focus = "cancel"
  } else {
    if (key === "clear") commands = 0
    opened = false
    focus = "open" // back to the button that opened the dialog
  }
}

function onAction(action: Action) {
  press(action.name === "dismiss" ? "cancel" : action.key)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "history", write, onAction })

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
    if (data === " " || data === "\r") {
      press(focus) // Space and Enter
    } else if (opened && data === "\x1b") {
      press("cancel") // Escape
    } else if (opened && (data === "\t" || data === "\x1b[Z")) {
      focus = focus === "cancel" ? "clear" : "cancel" // Tab and Shift+Tab
    }
  }
  draw()
})
