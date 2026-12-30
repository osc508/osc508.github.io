import { Client, type Action, type Element, type Tree } from "osc508"

const left = 22 // where the fields start
const width = 30 // of a field
const fields = [
  { key: "server", row: 0, value: "", error: "Enter a server", invalid: false },
  { key: "password", row: 2, value: "", error: "Enter a password", invalid: false },
  { key: "proxy", row: 4, value: "", error: "Enter a proxy server", invalid: false },
]
type Field = (typeof fields)[number]
const [server, password, proxy] = fields as [Field, Field, Field]

let focus = "server"
let caret = 0 // in the field with the focus
let useProxy = false
let status = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "group",
      label: "New connection",
      children: [
        { ...textField(server), label: "Server", required: true },
        { ...textField(password), label: "Password", required: true, secret: true },
        {
          key: "use-proxy",
          role: "checkbox",
          label: "Proxy server",
          checked: useProxy,
          actions: ["click"],
          bounds: { col: 0, row: proxy.row, cols: 16, rows: 1 },
        },
        { ...textField(proxy), labelledBy: ["use-proxy"], disabled: !useProxy },
        {
          key: "connect",
          role: "button",
          label: "Connect",
          actions: ["click"],
          bounds: { col: left, row: 6, cols: 11, rows: 1 },
        },
        { key: "status", role: "status", value: status },
      ],
    },
    focus,
  }
}

function textField(field: Field): Element {
  const element: Element = {
    key: field.key,
    role: "textbox",
    invalid: field.invalid,
    description: field.invalid ? field.error : undefined,
    actions: enabled(field.key) ? ["focus"] : [],
    bounds: { col: left, row: field.row, cols: width, rows: 1 },
  }
  if (field === password) return element // a password never leaves the program
  const selection = field.key === focus ? { anchor: caret, focus: caret } : undefined
  return { ...element, value: field.value, selection }
}

function draw() {
  write("\x1b[?25l\x1b[H\x1b[J")
  drawAt(0, server.row, "Server (required):")
  drawAt(0, password.row, "Password (required):")
  const box = `[${useProxy ? "x" : " "}] Proxy server`
  drawAt(0, proxy.row, `${focus === "use-proxy" ? "\x1b[7m" : ""}${box}\x1b[0m`)
  for (const field of fields) {
    const text = field === password ? "*".repeat(field.value.length) : field.value
    const style = enabled(field.key) ? "\x1b[4m" : "\x1b[2;4m"
    drawAt(left, field.row, `${style}${text.padEnd(width)}\x1b[0m`)
    if (field.invalid) drawAt(left, field.row + 1, field.error)
  }
  drawAt(left, 6, `${focus === "connect" ? "\x1b[7m" : ""}[ Connect ]\x1b[0m`)
  drawAt(left, 8, status)
  const field = focused()
  if (field) drawAt(left + caret, field.row, "\x1b[?25h") // shows the cursor
  if (client.wanted) client.publish(describe())
}

function drawAt(col: number, row: number, text: string) {
  write(`\x1b[${row + 1};${col + 1}H${text}`)
}

function enabled(key: string) {
  return key !== "proxy" || useProxy
}

// The field with the focus, unless it's on the check box or the button.
function focused() {
  return fields.find((field) => field.key === focus)
}

function moveTo(key: string) {
  focus = key
  caret = focused()?.value.length ?? 0
}

// Moves to the next or the previous control, and skips a disabled one.
function move(step: number) {
  const keys = ["server", "password", "use-proxy", "proxy", "connect"].filter(enabled)
  moveTo(keys[(keys.indexOf(focus) + step + keys.length) % keys.length]!)
}

function edit(field: Field, text: string, newCaret: number) {
  if (text.length >= width) return
  field.value = text
  field.invalid = false
  caret = newCaret
  status = ""
}

// Presses the check box or the button.
function click(key: string) {
  if (key === "connect") return connect()
  useProxy = !useProxy
  proxy.invalid = false
  status = ""
}

function connect() {
  for (const field of fields) field.invalid = enabled(field.key) && !field.value
  const invalid = fields.filter((field) => field.invalid)
  if (invalid[0]) {
    status = `Not connected: ${invalid.length} to fix`
    moveTo(invalid[0].key)
  } else {
    // A real program would connect to the server.
    status = `Connected to ${server.value}`
  }
}

function press(key: string) {
  const field = focused()
  if (key === "\t") {
    move(1)
  } else if (key === "\x1b[Z") {
    move(-1) // Shift+Tab
  } else if (!field) {
    if (key === " " || key === "\r") click(focus) // Space and Enter
  } else if (key === "\r") {
    connect() // Enter
  } else {
    typeIn(field, key)
  }
}

// Handles a key in a field.
function typeIn(field: Field, key: string) {
  const { value } = field
  if (key === "\x1b[D") {
    caret = Math.max(caret - 1, 0) // Left
  } else if (key === "\x1b[C") {
    caret = Math.min(caret + 1, value.length) // Right
  } else if (key === "\x7f" && caret > 0) {
    edit(field, value.slice(0, caret - 1) + value.slice(caret), caret - 1) // Backspace
  } else if (/^[ -~]$/.test(key)) {
    edit(field, value.slice(0, caret) + key + value.slice(caret), caret + 1)
  }
}

function onAction(action: Action) {
  moveTo(action.key)
  if (action.name === "click") click(action.key)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "connect", write, onAction })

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
