import { Client, type Action, type Element, type Tree } from "osc508"

const containers = ["Website", "Backend"]
const keys = ["website stop", "website pause", "backend stop", "backend pause"]

// Whether each button's container is stopped, or paused.
const isHalted = [false, false, false, false]
let focus = 0

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "group",
      label: "Containers",
      children: containers.map((container, i) => ({
        key: container,
        role: "group",
        label: container, // the panel's title, without its border
        children: [button(i * 2), button(i * 2 + 1)],
        bounds: { col: 0, row: i * 3, cols: 27, rows: 3 },
      })),
    },
    focus: keys[focus],
  }
}

function button(i: number): Element {
  const container = Math.floor(i / 2)
  return {
    key: keys[i],
    role: "button",
    // Not every screen reader says which group the button is in.
    label: `${text(i)} ${containers[container].toLowerCase()}`,
    actions: ["click"],
    bounds: { col: 2 + (i % 2) * 12, row: container * 3 + 1, cols: text(i).length + 4, rows: 1 },
  }
}

// What's on the button.
function text(i: number) {
  if (i % 2 === 0) return isHalted[i] ? "Start" : "Stop"
  return isHalted[i] ? "Resume" : "Pause"
}

function draw() {
  write("\x1b[H\x1b[J")
  for (const container of containers) {
    write(`┌─ ${container} ───────────────┐\r\n`)
    write("│                         │\r\n")
    write("└─────────────────────────┘\r\n")
  }
  for (let i = 0; i < 4; i++) {
    const style = i === focus ? "\x1b[7m" : ""
    const row = Math.floor(i / 2) * 3 + 2
    const col = (i % 2) * 12 + 3
    write(`\x1b[${row};${col}H${style}[ ${text(i)} ]\x1b[0m`)
  }
  if (client.wanted) client.publish(describe())
}

function press(i: number) {
  isHalted[i] = !isHalted[i]
}

function onKey(key: string) {
  if (key === " " || key === "\r") press(focus) // Space and Enter
  else if (key === "\t") focus = (focus + 1) % 4
  else if (key === "\x1b[Z") focus = (focus + 3) % 4 // Shift+Tab
}

function onAction(action: Action) {
  press(keys.indexOf(action.key))
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "containers", write, onAction })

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
