import { Client, type Tree } from "osc508"

const steps = [
  "Built in 12 seconds",
  "All 48 tests passed",
  "Uploaded 3 files",
  "Deploy finished",
]
const gap = 3000 // milliseconds between two steps

let log: string[] = []
let isDeploying = false

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "group",
      label: "Website",
      children: [
        {
          key: "deploy",
          role: "button",
          label: "Deploy",
          actions: ["click"],
          bounds: { col: 0, row: 0, cols: 10, rows: 1 },
        },
        {
          // It isn't live. Each new line is announced by itself instead.
          key: "log",
          role: "log",
          label: "Progress",
          children: log.map((line, i) => ({
            key: `line ${i}`,
            role: "text",
            label: line,
            bounds: { col: 0, row: i + 2, cols: line.length, rows: 1 },
          })),
        },
      ],
    },
    focus: "deploy",
  }
}

function draw() {
  write("\x1b[H\x1b[J\x1b[7m[ Deploy ]\x1b[0m\r\n")
  for (const line of log) write(`\r\n${line}`)
  if (client.wanted) client.publish(describe())
}

function deploy() {
  if (isDeploying) return
  log = []
  isDeploying = true
  setTimeout(tick, gap)
}

// Runs when a step is done.
function tick() {
  if (closing) return
  const line = steps[log.length]
  log.push(line)
  draw()
  client.announce(line)
  isDeploying = log.length < steps.length
  if (isDeploying) setTimeout(tick, gap)
}

function onKey(key: string) {
  if (key === " " || key === "\r") deploy() // Space and Enter
}

function onAction() {
  deploy()
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "deploy", write, onAction })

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
