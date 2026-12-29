import { Client, type Tree } from "osc508"

let running = false

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "group",
      label: "Dev server",
      children: [
        {
          key: "server", // stays the same when the label changes
          role: "button",
          label: label(),
          actions: ["click"],
          bounds: { col: 0, row: 0, cols: label().length + 4, rows: 1 },
        },
      ],
    },
    focus: "server",
  }
}

function label(): string {
  return running ? "Stop server" : "Start server"
}

function draw() {
  process.stdout.write(`\x1b[H\x1b[J\x1b[7m[ ${label()} ]\x1b[0m\x1b[1;3H`)
  if (client.wanted) client.publish(describe())
}

function press() {
  running = !running
}

const client = new Client({
  name: "server",
  write: (data) => process.stdout.write(data),
  onAction: () => press(),
})

process.stdin.setRawMode(true)
process.stdin.setEncoding("utf8")
process.stdout.write("\x1b[?1049h") // the alternate screen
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
      process.stdout.write("\x1b[?1049l")
      process.exit()
    }
    if (data === " " || data === "\r") press() // Space and Enter
  }
  draw()
})
