import { Client, type Action, type Element, type Tree } from "osc508"

const fields = [
  { name: "Hours", highest: 23, value: 7 },
  { name: "Minutes", highest: 59, value: 30 },
]
const width = 13

let focus = 0

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const children: Element[] = fields.map(({ name, highest, value }, i) => ({
    key: name,
    role: "spinbutton",
    label: name,
    num: value, // a number, so without the zero in "07"
    min: 0,
    max: highest,
    step: 1,
    actions: ["increment", "decrement"],
    bounds: { col: 0, row: i + 1, cols: width, rows: 1 },
  }))
  return {
    root: { key: "alarm", role: "group", label: "Alarm", children },
    focus: fields[focus].name,
  }
}

function draw() {
  write("\x1b[H\x1b[JAlarm\r\n")
  fields.forEach(({ name, value }, i) => {
    const style = i === focus ? "\x1b[7m" : ""
    write(`${style}${name.padEnd(9)}[${String(value).padStart(2, "0")}]\x1b[0m\r\n`)
  })
  if (client.wanted) client.publish(describe())
}

// Goes around at both ends: after 59 comes 0.
function change(step: number) {
  const field = fields[focus]
  const count = field.highest + 1
  field.value = (field.value + step + count) % count
}

function onKey(key: string) {
  if (key === "\t" || key === "\x1b[Z") focus = 1 - focus // Tab, Shift+Tab
  else if (key === "\x1b[A") change(1) // Up
  else if (key === "\x1b[B") change(-1) // Down
  else if (key === "\x1b[5~") change(5) // Page Up
  else if (key === "\x1b[6~") change(-5) // Page Down
  else if (key === "\x1b[H") fields[focus].value = 0 // Home
  else if (key === "\x1b[F") fields[focus].value = fields[focus].highest // End
}

function onAction(action: Action) {
  focus = fields.findIndex(({ name }) => name === action.key)
  change(action.name === "increment" ? 1 : -1)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "alarm", write, onAction })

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
