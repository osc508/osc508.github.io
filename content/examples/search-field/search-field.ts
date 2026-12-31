import { Client, type Action, type Element, type Tree } from "osc508"

const notes = [
  "Book list",
  "Bread recipe",
  "Budget for May",
  "Garden plan",
  "Holiday packing list",
  "Meeting with Sam",
  "Packing for Oslo",
  "Piano practice",
]
const left = 8 // where the field starts
const width = 24 // of the field

let text = ""
let caret = 0 // in the field
let inList = false // whether the focus is in the list instead of the field
let current = 0 // the note that the focus is on there
let opened = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const shown = matches()
  const children: Element[] = [
    {
      key: "search",
      role: "searchbox",
      label: "Search",
      value: text,
      selection: inList ? undefined : { anchor: caret, focus: caret },
      controls: shown.length > 0 ? ["notes"] : [],
      actions: ["focus"],
      bounds: { col: left, row: 0, cols: width, rows: 1 },
    },
    { key: "status", role: "status", value: status() },
  ]
  if (shown.length > 0) {
    children.push({
      key: "notes",
      role: "listbox",
      label: "Notes",
      children: shown.map((note, i) => ({
        key: note,
        role: "option",
        label: note,
        selected: inList && i === current,
        pos: i + 1,
        size: shown.length,
        actions: ["click"],
        bounds: { col: 0, row: i + 3, cols: left + width, rows: 1 },
      })),
    })
  }
  return {
    root: { key: "root", role: "group", label: "Notebook", children },
    focus: inList ? shown[current] : "search",
  }
}

// The notes that have the text in their name.
function matches(): string[] {
  return notes.filter((note) => note.toLowerCase().includes(text.toLowerCase()))
}

function status(): string {
  if (opened) return `Opened ${opened}`
  const count = matches().length
  return count === 0 ? "No notes" : count === 1 ? "1 note" : `${count} notes`
}

function draw() {
  write(`\x1b[H\x1b[JSearch: \x1b[4m${text.padEnd(width)}\x1b[0m\r\n${status()}\r\n`)
  matches().forEach((note, i) => {
    write(inList && i === current ? `\r\n\x1b[7m> ${note}\x1b[0m` : `\r\n  ${note}`)
  })
  // Leaves the cursor where the focus is.
  write(inList ? `\x1b[${current + 4};1H` : `\x1b[1;${left + caret + 1}H`)
  if (client.wanted) client.publish(describe())
}

function edit(newText: string, newCaret: number) {
  if (newText.length >= width) return
  text = newText
  caret = newCaret
  current = 0
  opened = ""
}

function pressInList(key: string) {
  if (key === "\x1b[A") current = Math.max(current - 1, 0) // Up
  else if (key === "\x1b[B") current = Math.min(current + 1, matches().length - 1) // Down
  else if (key === "\r") opened = matches()[current] // Enter
  else if (["\t", "\x1b[Z", "\x1b", "/"].includes(key)) inList = false // Tab, Shift+Tab, Escape
}

function pressInField(key: string) {
  if (["\t", "\x1b[Z", "\x1b[B"].includes(key)) {
    inList = matches().length > 0 // Tab, Shift+Tab and Down
  } else if (key === "\x1b") {
    edit("", 0) // Escape
  } else if (key === "\x1b[D") {
    caret = Math.max(caret - 1, 0) // Left
  } else if (key === "\x1b[C") {
    caret = Math.min(caret + 1, text.length) // Right
  } else if (key === "\x7f" && caret > 0) {
    edit(text.slice(0, caret - 1) + text.slice(caret), caret - 1) // Backspace
  } else if (/^[ -~]$/.test(key)) {
    edit(text.slice(0, caret) + key + text.slice(caret), caret + 1)
  }
}

function onAction(action: Action) {
  inList = action.name === "click"
  if (inList) {
    current = matches().indexOf(action.key)
    opened = action.key
  }
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "notebook", write, onAction })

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
      write("\x1b[?1049l")
      process.exit()
    }
    for (const key of data.startsWith("\x1b") ? [data] : data) {
      if (inList) pressInList(key)
      else pressInField(key)
    }
  }
  draw()
})
