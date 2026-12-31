import { Client, type Tree } from "osc508"

const meters = ["CPU", "Memory", "Disk"]
// A real program would ask the system for these. Each line is one reading.
const readings = [
  [30, 72, 55],
  [45, 81, 55],
  [38, 92, 56],
  [60, 94, 56],
  [35, 78, 56],
]
const gap = 3000 // milliseconds between two readings
const high = 90
const width = 33

let reading = 0
let focus = 0

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "group",
      label: "Server",
      children: [
        ...meters.map((name, i) => ({
          key: name,
          role: "meter" as const,
          label: name, // without the number
          description: isHigh(i) ? "Almost full" : undefined, // it's red on the screen
          num: readings[reading][i],
          min: 0,
          max: 100,
          bounds: { col: 0, row: i + 1, cols: width, rows: 1 },
        })),
        { key: "status", role: "status", value: status() },
      ],
    },
    focus: meters[focus],
  }
}

function isHigh(i: number): boolean {
  return readings[reading][i] >= high
}

function status(): string {
  const i = meters.findIndex((_, i) => isHigh(i))
  return i === -1 ? "" : `${meters[i]} is almost full`
}

function draw() {
  write("\x1b[H\x1b[JServer\r\n")
  meters.forEach((name, i) => {
    const number = readings[reading][i]
    const filled = Math.floor(number / 5)
    const bar = "#".repeat(filled) + "-".repeat(20 - filled)
    const style = (i === focus ? "\x1b[7m" : "") + (isHigh(i) ? "\x1b[31m" : "")
    write(`${style}${name.padEnd(8)}${bar} ${`${number}`.padStart(3)}%\x1b[0m\r\n`)
  })
  write(`\r\n${status()}`)
  if (client.wanted) client.publish(describe())
}

// Runs when there's a new reading.
function tick() {
  if (closing) return
  reading = (reading + 1) % readings.length
  draw()
}

function onKey(key: string) {
  if (key === "\x1b[A") focus = Math.max(focus - 1, 0) // Up
  if (key === "\x1b[B") focus = Math.min(focus + 1, meters.length - 1) // Down
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "monitor", write })

process.stdin.setRawMode(true)
process.stdin.setEncoding("utf8")
write("\x1b[?1049h\x1b[?25l") // the alternate screen, without a cursor
client.start()
draw()
setInterval(tick, gap)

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
