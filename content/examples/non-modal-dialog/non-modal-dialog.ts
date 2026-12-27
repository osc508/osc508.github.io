import { Client, type Action, type Element, type Tree } from "osc508"

const noteWidth = 56
const noteRows = 5
const fields: Record<string, string> = {
  find: "Find",
  replacement: "Replace with",
}
const fieldWidth = 30
const buttons = [
  { key: "next", label: "Find Next", col: 13 },
  { key: "replace", label: "Replace", col: 27 },
  { key: "close", label: "Close", col: 39 },
]
// While the dialog is open.
const tabOrder = [
  ...Object.keys(fields),
  ...buttons.map(({ key }) => key),
  "note",
]

let opened = false
let focus = "note"
const values: Record<string, string> = {
  note: `Boil the potatoes in the stock.
Fry the leeks in butter.
Add the leeks to the stock.
Serve with bread.`,
  find: "",
  replacement: "",
}
// The caret is the second number.
const selections: Record<string, [number, number]> = {
  note: [0, 0],
  find: [0, 0],
  replacement: [0, 0],
}
let status = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const [anchor, caret] = selections.note
  const note: Element = {
    key: "note",
    role: "textbox",
    label: "Note",
    multiline: true,
    value: values.note,
    selection: { anchor, focus: caret },
    actions: ["focus"],
    bounds: { col: 0, row: 0, cols: noteWidth, rows: noteRows },
  }
  const dialog: Element = {
    key: "dialog",
    role: "dialog",
    label: "Find and Replace",
    actions: ["dismiss"],
    bounds: { col: 0, row: 6, cols: 56, rows: 6 },
    children: [
      ...Object.keys(fields).map((key, i) => field(key, 7 + i)),
      { key: "status", role: "status", value: status },
      ...buttons.map(({ key, label, col }) => button(key, label, col)),
    ],
  }
  return {
    root: {
      key: "root",
      role: "group",
      label: "Notes",
      // The note is always here, also while the dialog is open.
      children: opened ? [note, dialog] : [note],
    },
    focus,
  }
}

function field(key: string, row: number): Element {
  const [anchor, caret] = selections[key]
  return {
    key,
    role: "textbox",
    label: fields[key],
    value: values[key],
    selection: key === focus ? { anchor, focus: caret } : undefined,
    actions: ["focus"],
    bounds: { col: 16, row, cols: fieldWidth, rows: 1 },
  }
}

function button(key: string, label: string, col: number): Element {
  return {
    key,
    role: "button",
    label,
    actions: ["click"],
    bounds: { col, row: 10, cols: label.length + 4, rows: 1 },
  }
}

function draw() {
  const { note } = values
  const start = Math.min(...selections.note)
  const end = Math.max(...selections.note)
  const selected = `\x1b[7m${note.slice(start, end)}\x1b[0m`
  const text = note.slice(0, start) + selected + note.slice(end)
  write(`\x1b[?25l\x1b[H\x1b[J${text.replaceAll("\n", "\r\n")}`)
  if (opened) {
    drawAt(0, 6, `┌─ Find and Replace ${"─".repeat(35)}┐`)
    for (let row = 7; row < 11; row++) {
      drawAt(0, row, `│${" ".repeat(54)}│`)
    }
    drawAt(0, 11, `└${"─".repeat(54)}┘`)
    Object.entries(fields).forEach(([key, label], i) => {
      const value = values[key].padEnd(fieldWidth)
      drawAt(2, 7 + i, `${`${label}:`.padStart(13)} \x1b[4m${value}\x1b[0m`)
    })
    drawAt(2, 9, status)
    for (const { key, label, col } of buttons) {
      const style = key === focus ? "\x1b[7m" : ""
      drawAt(col, 10, `${style}[ ${label} ]\x1b[0m`)
    }
  } else {
    drawAt(0, 6, "Ctrl+F: Find and Replace")
  }
  if (focus in values) {
    const caret = selections[focus][1]
    const [row, col] =
      focus === "note"
        ? position(caret)
        : [7 + tabOrder.indexOf(focus), 16 + caret]
    drawAt(col, row, "\x1b[?25h") // shows the cursor
  }
  if (client.wanted) client.publish(describe())
}

function drawAt(col: number, row: number, text: string) {
  write(`\x1b[${row + 1};${col + 1}H${text}`)
}

// The row and column of a place in the note.
function position(offset: number): [number, number] {
  const before = values.note.slice(0, offset).split("\n")
  return [before.length - 1, before[before.length - 1].length]
}

function moveTo(key: string) {
  focus = key
}

function click(key: string) {
  if (key === "next") {
    status = findNext()
  } else if (key === "replace") {
    const start = Math.min(...selections.note)
    const end = Math.max(...selections.note)
    const found = values.note.slice(start, end)
    if (found && found === values.find) {
      replaceSelection("note", values.replacement)
      status = `Replaced. ${findNext()}`
    } else {
      status = findNext()
    }
  } else if (key === "close") {
    opened = false
    moveTo("note")
  }
}

// Selects the next match in the note, and returns what to say about it.
function findNext(): string {
  const { note, find } = values
  let start = note.indexOf(find, Math.max(...selections.note))
  if (start < 0) start = note.indexOf(find) // from the top again
  if (!find || start < 0) return "No matches"
  selections.note = [start, start + find.length]
  const [row] = position(start)
  return `Line ${row + 1}: ${note.split("\n")[row]}`
}

function replaceSelection(key: string, text: string) {
  const start = Math.min(...selections[key])
  const end = Math.max(...selections[key])
  values[key] = values[key].slice(0, start) + text + values[key].slice(end)
  moveCaret(key, start + text.length)
}

function moveCaret(key: string, caret: number) {
  selections[key] = [caret, caret]
}

function press(key: string) {
  if (key === "\x06") {
    opened = true // Ctrl+F
    status = ""
    moveTo("find")
  } else if (opened && (key === "\t" || key === "\x1b[Z")) {
    const step = key === "\t" ? 1 : tabOrder.length - 1 // Tab and Shift+Tab
    moveTo(tabOrder[(tabOrder.indexOf(focus) + step) % tabOrder.length])
  } else if (focus === "note") {
    edit(key)
  } else if (key === "\x1b") {
    click("close") // Escape
  } else if (focus in fields) {
    if (key === "\r") click("next") // Enter
    else edit(key)
  } else if (key === " " || key === "\r") {
    click(focus) // Space and Enter
  }
}

// Handles a key in the note or in a field.
function edit(key: string) {
  const text = values[focus]
  const caret = selections[focus][1]
  const lines = text.split("\n")
  if (key === "\x1b[D") {
    moveCaret(focus, Math.max(caret - 1, 0)) // Left
  } else if (key === "\x1b[C") {
    moveCaret(focus, Math.min(caret + 1, text.length)) // Right
  } else if ((key === "\x1b[A" || key === "\x1b[B") && focus === "note") {
    let [row, col] = position(caret) // Up and Down
    row += key === "\x1b[B" ? 1 : -1
    if (row in lines) {
      const before = lines.slice(0, row).map((line) => `${line}\n`).join("")
      moveCaret(focus, before.length + Math.min(col, lines[row].length))
    }
  } else if (key === "\x7f") {
    const [start, end] = selections[focus] // Backspace
    if (start === end) selections[focus] = [Math.max(start - 1, 0), end]
    replaceSelection(focus, "")
  } else if (key === "\r") {
    if (lines.length < noteRows) replaceSelection(focus, "\n") // Enter
  } else if (/^[ -~]$/.test(key)) {
    const width = focus === "note" ? noteWidth : fieldWidth
    const line = lines[text.slice(0, caret).split("\n").length - 1]
    if (line.length < width - 1) replaceSelection(focus, key)
  }
}

function onAction(action: Action) {
  if (action.name === "dismiss") click("close")
  else if (action.name === "focus") moveTo(action.key)
  else click(action.key)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "notes", write, onAction })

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
