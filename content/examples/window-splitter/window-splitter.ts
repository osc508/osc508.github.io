import { Client, type Action, type Tree } from "osc508"

const files: [string, string[]][] = [
  ["groceries.txt", ["Oat milk and bread", "Tomatoes", "Dark chocolate"]],
  ["to-do.txt", ["Water the plants", "Call Sam", "Book a train to Malmö"]],
  ["birthdays.txt", ["Kim, 4 March", "Ada, 19 June", "Sam, 2 November"]],
]
const total = 50 // columns for both panes
const least = 20 // percent for the left pane
const most = 80
const step = 10

let split = 40 // percent for the left pane
let current = 0
let onSplitter = false // whether the focus is on the splitter instead of the list

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const cols = (total * split) / 100
  const [name, lines] = files[current]
  return {
    root: {
      key: "root",
      role: "region",
      label: "Notes",
      children: [
        {
          key: "files",
          role: "listbox",
          label: "Files",
          children: files.map(([file], i) => ({
            key: file,
            role: "option",
            label: file, // the whole name, even if the pane is too narrow for it
            selected: i === current,
            pos: i + 1,
            size: files.length,
            actions: ["click"],
            bounds: { col: 0, row: i, cols, rows: 1 },
          })),
        },
        {
          key: "splitter",
          role: "separator",
          label: "Files", // the pane that it makes wider
          num: split,
          min: least,
          max: most,
          step,
          controls: ["files"],
          actions: ["increment", "decrement"],
          bounds: { col: cols, row: 0, cols: 1, rows: files.length },
        },
        {
          key: "preview",
          role: "group",
          label: name,
          children: lines.map((line, i) => ({ key: `line ${i}`, role: "text", label: line })),
        },
      ],
    },
    focus: onSplitter ? "splitter" : name,
  }
}

function draw() {
  write("\x1b[H\x1b[J")
  const cols = (total * split) / 100
  files.forEach(([file], i) => {
    const left = fit(`${i === current ? ">" : " "} ${file}`, cols)
    const right = fit(files[current][1][i], total - cols)
    const style = i === current && !onSplitter ? "\x1b[7m" : ""
    write(`${style}${left}\x1b[0m${onSplitter ? "\x1b[7m" : ""}│\x1b[0m ${right}\r\n`)
  })
  if (client.wanted) client.publish(describe())
}

// Cuts the text off or adds spaces to it, so that it fills the pane.
function fit(text: string, cols: number): string {
  return text.slice(0, cols).padEnd(cols)
}

function resize(to: number) {
  split = Math.max(least, Math.min(to, most))
}

function onKey(key: string) {
  if (key === "\t" || key === "\x1b[Z") {
    onSplitter = !onSplitter // Tab and Shift+Tab
  } else if (onSplitter) {
    if (key === "\x1b[D") resize(split - step) // Left
    else if (key === "\x1b[C") resize(split + step) // Right
    else if (key === "\x1b[H") resize(least) // Home
    else if (key === "\x1b[F") resize(most) // End
  } else if (key === "\x1b[A") {
    current = Math.max(current - 1, 0) // Up
  } else if (key === "\x1b[B") {
    current = Math.min(current + 1, files.length - 1) // Down
  }
}

function onAction(action: Action) {
  if (action.name === "increment") resize(split + step)
  else if (action.name === "decrement") resize(split - step)
  else current = files.findIndex(([file]) => file === action.key)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "notes", write, onAction })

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
