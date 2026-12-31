import { Client, type Action, type Tree } from "osc508"

const length = 20 // seconds
const gap = 1000 // milliseconds between two ticks

let left = length
let ticker: NodeJS.Timeout | undefined // while it's running
let focus = "start"
let status = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "group",
      label: "Kitchen timer",
      children: [
        {
          // It isn't live, or the user would hear every second.
          key: "timer",
          role: "timer",
          label: "Tea",
          value: clock(),
          bounds: { col: 0, row: 0, cols: 9, rows: 1 },
        },
        {
          key: "start",
          role: "button",
          label: ticker ? "Pause" : "Start",
          actions: ["click"],
          bounds: { col: 0, row: 2, cols: 9, rows: 1 },
        },
        {
          key: "reset",
          role: "button",
          label: "Reset",
          actions: ["click"],
          bounds: { col: 10, row: 2, cols: 9, rows: 1 },
        },
        { key: "status", role: "status", value: status },
      ],
    },
    focus,
  }
}

// The time that's left, for the screen.
function clock(): string {
  return `${Math.floor(left / 60)}:${`${left % 60}`.padStart(2, "0")}`
}

// The time that's left, in words.
function spoken(): string {
  return left === 1 ? "1 second left" : `${left} seconds left`
}

function draw() {
  const style = (key: string) => (key === focus ? "\x1b[7m" : "")
  write(`\x1b[H\x1b[JTea  ${clock()}\r\n\r\n`)
  write(`${style("start")}[ ${ticker ? "Pause" : "Start"} ]\x1b[0m `)
  write(`${style("reset")}[ Reset ]\x1b[0m\r\n\r\n${status}`)
  if (client.wanted) client.publish(describe())
}

// Runs every second.
function tick() {
  if (closing) return
  left -= 1
  if (left === 0) {
    pause()
    status = "Your tea is ready"
  }
  draw()
  if (left === 10) client.announce(spoken())
}

function pause() {
  clearInterval(ticker)
  ticker = undefined
}

function press(key: string) {
  if (key === "start" && ticker) {
    pause()
    return
  }
  if (key === "reset") pause()
  if (key === "reset" || left === 0) {
    left = length
    status = ""
  }
  if (key === "start") ticker = setInterval(tick, gap)
}

function onKey(key: string) {
  if (key === "\t" || key === "\x1b[Z") {
    focus = focus === "start" ? "reset" : "start" // Tab and Shift+Tab
  } else if (key === " " || key === "\r") {
    press(focus) // Space and Enter
  } else if (key === "t") {
    client.announce(spoken())
  }
}

function onAction(action: Action) {
  press(action.key)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "tea", write, onAction })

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
