import { Client, type Tree } from "osc508"

const days: [string, number][] = [
  ["Monday", 40],
  ["Tuesday", 62],
  ["Wednesday", 55],
  ["Thursday", 84],
  ["Friday", 71],
  ["Saturday", 23],
  ["Sunday", 12],
]
const summary = "Most on Thursday, 84. Fewest on Sunday, 12."
const trend = "Response time, down from 180 to 95 ms over the week"
const width = 30

// Everything that the user can move to: the summary, the bars and the small chart below.
const stops = ["summary", ...days.map(([day]) => day), "trend"]
let focus = 0

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "region",
      label: "Website statistics",
      children: [
        {
          key: "chart",
          role: "figure",
          label: "Visitors this week",
          bounds: { col: 0, row: 0, cols: summary.length, rows: days.length + 2 },
          children: [
            {
              key: "summary",
              role: "text",
              label: summary,
              bounds: { col: 0, row: 1, cols: summary.length, rows: 1 },
            },
            {
              key: "bars",
              role: "list",
              children: days.map(([day, visitors], i) => ({
                key: day,
                role: "listitem",
                label: `${day}, ${visitors}`,
                pos: i + 1,
                size: days.length,
                bounds: { col: 0, row: i + 2, cols: width, rows: 1 },
              })),
            },
          ],
        },
        {
          key: "trend",
          role: "image",
          label: trend,
          bounds: { col: 0, row: days.length + 3, cols: width, rows: 1 },
        },
      ],
    },
    focus: stops[focus],
  }
}

function draw() {
  write("\x1b[H\x1b[JVisitors this week\r\n")
  drawLine("summary", summary)
  for (const [day, visitors] of days) {
    const bar = "#".repeat(Math.floor(visitors / 4))
    drawLine(day, `${day.slice(0, 3)}  ${bar.padEnd(22)}${`${visitors}`.padStart(3)}`)
  }
  write("\r\n")
  drawLine("trend", "Response time  █▇▇▅▄▂▂  95 ms")
  if (client.wanted) client.publish(describe())
}

function drawLine(key: string, text: string) {
  write(key === stops[focus] ? `\x1b[7m${text}\x1b[0m\r\n` : `${text}\r\n`)
}

function onKey(key: string) {
  if (key === "\x1b[A") focus = Math.max(focus - 1, 0) // Up
  else if (key === "\x1b[B") focus = Math.min(focus + 1, stops.length - 1) // Down
  else if (key === "\x1b[H") focus = 0 // Home
  else if (key === "\x1b[F") focus = stops.length - 1 // End
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "statistics", write })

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
