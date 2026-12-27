import { Client, type Action, type Element, type Tree } from "osc508"

const fields: Record<string, string> = {
  street: "Street",
  city: "City",
  state: "State",
  zip: "Zip",
  instructions: "Special instructions",
}
const buttons = [
  { key: "verify", label: "Verify Address", col: 19 },
  { key: "add", label: "Add", col: 38 },
  { key: "cancel", label: "Cancel", col: 46 },
]
const tabOrder = [...Object.keys(fields), ...buttons.map(({ key }) => key)]
const hint = [
  "For example, gate code or other information",
  "to help the driver find you",
]
const width = 30 // of a field

let address = "No delivery address"
let opened = false
let focus = "open"
let values: Record<string, string> = {}
let caret = 0 // in the field that has the focus
let status = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const dialog: Element = {
    key: "dialog",
    role: "dialog",
    label: "Add Delivery Address",
    actions: ["dismiss"],
    bounds: { col: 2, row: 4, cols: 56, rows: 11 },
    children: [
      ...Object.keys(fields).map((key, i) => field(key, 5 + i)),
      {
        key: "hint",
        role: "text",
        label: hint.join(" "),
        bounds: { col: 13, row: 10, cols: 43, rows: 2 },
      },
      { key: "status", role: "status", value: status },
      ...buttons.map(({ key, label, col }) => button(key, label, col, 13)),
    ],
  }
  const page: Element[] = [
    {
      key: "address",
      role: "text",
      label: address,
      bounds: { col: 0, row: 0, cols: address.length, rows: 1 },
    },
    button("open", "Add Delivery Address", 0, 2),
  ]
  return {
    root: {
      key: "root",
      role: "group",
      label: "Checkout",
      // Only the dialog while it's open, and not what's behind it.
      children: opened ? [dialog] : page,
    },
    focus,
  }
}

function field(key: string, row: number): Element {
  return {
    key,
    role: "textbox",
    label: fields[key],
    describedBy: key === "instructions" ? ["hint"] : undefined,
    value: values[key],
    selection: key === focus ? { anchor: caret, focus: caret } : undefined,
    actions: ["focus"],
    bounds: { col: 26, row, cols: width, rows: 1 },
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
  write(`\x1b[?25l\x1b[H\x1b[J${address}`)
  drawButton("open", "Add Delivery Address", 0, 2)
  if (opened) {
    drawAt(2, 4, `┌─ Add Delivery Address ${"─".repeat(31)}┐`)
    for (let row = 5; row < 14; row++) {
      drawAt(2, row, `│${" ".repeat(54)}│`)
    }
    drawAt(2, 14, `└${"─".repeat(54)}┘`)
    Object.entries(fields).forEach(([key, label], i) => {
      const value = values[key].padEnd(width)
      drawAt(4, 5 + i, `${`${label}:`.padStart(21)} \x1b[4m${value}\x1b[0m`)
    })
    drawAt(13, 10, hint[0])
    drawAt(13, 11, hint[1])
    drawAt(26, 12, status)
    for (const { key, label, col } of buttons) drawButton(key, label, col, 13)
    if (focus in fields) {
      const row = 5 + tabOrder.indexOf(focus)
      drawAt(26 + caret, row, "\x1b[?25h") // shows the cursor
    }
  }
  if (client.wanted) client.publish(describe())
}

function drawButton(key: string, label: string, col: number, row: number) {
  const style = key === focus ? "\x1b[7m" : ""
  drawAt(col, row, `${style}[ ${label} ]\x1b[0m`)
}

function drawAt(col: number, row: number, text: string) {
  write(`\x1b[${row + 1};${col + 1}H${text}`)
}

function moveTo(key: string) {
  focus = key
  caret = values[key]?.length ?? 0
}

function click(key: string) {
  if (key === "verify") {
    // A real program would look the address up.
    const { street, city, state, zip } = values
    const complete = street && city && state && zip
    status = complete ? "Address verified" : "Address incomplete"
  } else if (key === "open") {
    opened = true
    values = { street: "", city: "", state: "", zip: "", instructions: "" }
    status = ""
    moveTo("street")
  } else if (key === "add" || key === "cancel") {
    if (key === "add") {
      address = `Delivery address: ${values.street}, ${values.city}`
    }
    opened = false
    moveTo("open") // back to the button that opened the dialog
  }
}

function edit(text: string, newCaret: number) {
  values[focus] = text
  caret = newCaret
  status = ""
}

function press(key: string) {
  if (opened && key === "\x1b") {
    click("cancel") // Escape
  } else if (opened && (key === "\t" || key === "\x1b[Z")) {
    const step = key === "\t" ? 1 : tabOrder.length - 1 // Tab and Shift+Tab
    moveTo(tabOrder[(tabOrder.indexOf(focus) + step) % tabOrder.length])
  } else if (!(focus in fields)) {
    if (key === " " || key === "\r") click(focus) // Space and Enter
  } else {
    const text = values[focus]
    if (key === "\x1b[D") {
      caret = Math.max(caret - 1, 0) // Left
    } else if (key === "\x1b[C") {
      caret = Math.min(caret + 1, text.length) // Right
    } else if (key === "\x7f" && caret > 0) {
      edit(text.slice(0, caret - 1) + text.slice(caret), caret - 1) // Backspace
    } else if (/^[ -~]$/.test(key) && text.length < width - 1) {
      edit(text.slice(0, caret) + key + text.slice(caret), caret + 1)
    }
  }
}

function onAction(action: Action) {
  if (action.name === "dismiss") click("cancel")
  else if (action.name === "focus") moveTo(action.key)
  else click(action.key)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "checkout", write, onAction })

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
