import { Client, type Action, type Element, type Tree } from "osc508"

const buttons = [
  { label: "Fetch", tooltip: "Gets new commits, but leaves your files alone", done: "Fetched" },
  { label: "Pull", tooltip: "Gets new commits and adds them to your branch", done: "Pulled" },
  { label: "Push", tooltip: "Sends your commits to the server", done: "Pushed" },
]
type Button = (typeof buttons)[number]

let focus = 0
let isOpen = true // whether the tooltip of the button with the focus is showing
let status = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const children = buttons.flatMap((button, i): Element[] => {
    const { label } = button
    const element: Element = {
      key: label,
      role: "button",
      label,
      actions: ["click"],
      bounds: { col: left(i), row: 0, cols: label.length + 4, rows: 1 },
    }
    if (!isOpen || i !== focus) return [element]
    return [{ ...element, describedBy: ["tooltip"] }, describeTooltip(button)]
  })
  children.push({ key: "status", role: "status", value: status })
  return {
    root: { key: "root", role: "group", label: "Repository", children },
    focus: buttons[focus].label, // never the tooltip
  }
}

function describeTooltip({ tooltip }: Button): Element {
  return {
    key: "tooltip",
    role: "tooltip",
    label: tooltip,
    actions: ["dismiss"],
    bounds: { col: left(focus), row: 1, cols: tooltip.length + 4, rows: 3 },
  }
}

// The column that a button starts in, and its tooltip too.
function left(i: number) {
  return buttons.slice(0, i).reduce((col, { label }) => col + label.length + 5, 0)
}

function draw() {
  write("\x1b[H\x1b[J")
  buttons.forEach(({ label }, i) => {
    write(`${i === focus ? "\x1b[7m" : ""}[ ${label} ]\x1b[0m `)
  })
  if (isOpen) {
    const { tooltip } = buttons[focus]
    const line = "─".repeat(tooltip.length + 2)
    drawAt(left(focus), 1, `┌${line}┐`)
    drawAt(left(focus), 2, `│ ${tooltip} │`)
    drawAt(left(focus), 3, `└${line}┘`)
  }
  drawAt(0, 5, status)
  if (client.wanted) client.publish(describe())
}

function drawAt(col: number, row: number, text: string) {
  write(`\x1b[${row + 1};${col + 1}H${text}`)
}

function move(step: number) {
  focus = (focus + step + buttons.length) % buttons.length
  isOpen = true
}

function press(button: Button) {
  status = button.done // a real program would run Git here
}

function onKey(key: string) {
  if (key === "\t") move(1)
  else if (key === "\x1b[Z") move(-1) // Shift+Tab
  else if (key === "\x1b") isOpen = false // Escape
  else if (key === " " || key === "\r") press(buttons[focus])
}

function onAction(action: Action) {
  const button = buttons.find(({ label }) => label === action.key)
  if (button) press(button)
  else isOpen = false
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "repository", write, onAction })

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
