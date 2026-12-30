import { Client, type Element, type Tree } from "osc508"

const width = 40 // of the bar on the screen
const size = 5 // of the part that moves
const gap = 250 // milliseconds between two frames

let status = ""
let frames = 0 // since the install started

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const children: Element[] = [
    {
      key: "update",
      role: "button",
      label: "Update",
      actions: ["click"],
      bounds: { col: 0, row: 0, cols: 10, rows: 1 },
    },
    {
      // Says what's happening, but not how far along it is.
      key: "status",
      role: "status",
      value: status,
      bounds: { col: 0, row: 2, cols: width, rows: 1 },
    },
  ]
  if (status === "Installing") {
    children.push({
      // Without a number, because nobody knows how long it takes.
      key: "install",
      role: "progressbar",
      label: "Install",
      bounds: { col: 0, row: 3, cols: width, rows: 1 },
    })
  }
  return {
    root: { key: "root", role: "group", label: "Updater", children },
    focus: "update",
  }
}

// The bar on the screen.
function bar(): string {
  if (status === "Installing") {
    const start = frames % (width - size + 1)
    return "-".repeat(start) + "#".repeat(size) + "-".repeat(width - size - start)
  }
  return ""
}

function draw() {
  write(`\x1b[H\x1b[J\x1b[7m[ Update ]\x1b[0m\r\n\r\n${status}\r\n${bar()}`)
  if (client.wanted) client.publish(describe())
}

function update() {
  if (status === "Installing") return
  status = "Installing"
  frames = 0
  setTimeout(tick, gap)
}

// Runs several times a second while there's something to wait for.
function tick() {
  if (closing) return
  frames += 1
  if (frames === 20) status = "Update installed"
  draw()
  if (status === "Installing") setTimeout(tick, gap)
}

function onKey(key: string) {
  if (key === " " || key === "\r") update() // Space and Enter
}

function onAction() {
  update()
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "updater", write, onAction })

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
