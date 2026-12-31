import { Client, type Action, type Tree } from "osc508"

const rules = [
  "Welcome to the community garden.",
  "Each plot is 3 metres by 4.",
  "Plots are given out in March.",
  "Water your plot in the morning.",
  "The shed has tools for everybody.",
  "Clean the tools before you put them back.",
  "Compost goes in the green bin.",
  "Dogs have to stay on a lead.",
  "The gate closes at sunset.",
  "Bring your own gloves and seeds.",
  "Harvest day is in early September.",
  "Questions? Ask Kim at plot 7.",
]
const rows = 5 // how many lines fit on the screen
const width = 42
const last = rules.length - rows // the furthest that it scrolls

let top = 0 // the first line on the screen
let current = 0 // the line that the user is on
let onScrollbar = false // whether the focus is there instead of in the text

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "region",
      label: "Garden",
      children: [
        {
          key: "rules",
          role: "group",
          label: "Rules",
          description: `Lines ${top + 1} to ${top + rows} of ${rules.length}`,
          actions: ["scroll_up", "scroll_down"],
          bounds: { col: 0, row: 0, cols: width, rows },
          children: rules.slice(top, top + rows).map((line, i) => ({
            key: `line ${top + i + 1}`,
            role: "text",
            label: line,
            bounds: { col: 0, row: i, cols: width, rows: 1 },
          })),
        },
        {
          key: "scrollbar",
          role: "scrollbar",
          label: "Rules",
          num: top,
          min: 0,
          max: last,
          step: 1,
          controls: ["rules"],
          actions: ["increment", "decrement"],
          bounds: { col: width + 1, row: 0, cols: 1, rows },
        },
      ],
    },
    focus: onScrollbar ? "scrollbar" : `line ${current + 1}`,
  }
}

function draw() {
  write("\x1b[H\x1b[J")
  const thumb = Math.floor((top * 3) / last) // it's two rows high
  for (let i = 0; i < rows; i++) {
    const style = !onScrollbar && top + i === current ? "\x1b[7m" : ""
    const bar = i === thumb || i === thumb + 1 ? "█" : "│"
    const colour = onScrollbar ? "\x1b[36m" : ""
    write(`${style}${rules[top + i].padEnd(width)}\x1b[0m ${colour}${bar}\x1b[0m\r\n`)
  }
  if (client.wanted) client.publish(describe())
}

// Moves the focus this many lines, and scrolls if the new one isn't on the screen.
function move(lines: number) {
  current = Math.max(0, Math.min(current + lines, rules.length - 1))
  top = Math.max(current - rows + 1, Math.min(top, current))
}

// Scrolls this many lines, and keeps the current line on the screen.
function scroll(lines: number) {
  top = Math.max(0, Math.min(top + lines, last))
  current = Math.max(top, Math.min(current, top + rows - 1))
}

function onKey(key: string) {
  const go = onScrollbar ? scroll : move
  if (key === "\t" || key === "\x1b[Z") onScrollbar = !onScrollbar // Tab and Shift+Tab
  else if (key === "\x1b[A") go(-1) // Up
  else if (key === "\x1b[B") go(1) // Down
  else if (key === "\x1b[5~") go(-rows) // Page Up
  else if (key === "\x1b[6~") go(rows) // Page Down
  else if (key === "\x1b[H") go(-rules.length) // Home
  else if (key === "\x1b[F") go(rules.length) // End
}

function onAction(action: Action) {
  if (action.name === "scroll_up") scroll(-rows)
  else if (action.name === "scroll_down") scroll(rows)
  else scroll(action.name === "increment" ? 1 : -1)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "garden", write, onAction })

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
