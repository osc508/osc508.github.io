import { Client, type Action, type Element, type Tree } from "osc508"

const commits = [
  ["4e0e2c1", "Ada", "Fix login redirect"],
  ["c5ff174", "Sam", "Add dark mode"],
  ["91b3d07", "Ada", "Speed up search"],
  ["e27a6f5", "Kim", "Update the install guide"],
  ["0d48c9b", "Sam", "Remove unused icons"],
  ["7fa15e2", "Kim", "Sort invoices by date"],
  ["b60c83d", "Ada", "Handle empty passwords"],
  ["3c9e7a4", "Sam", "Translate the menu"],
  ["a8d2f16", "Kim", "Cache profile pictures"],
  ["5b71e0c", "Ada", "Create the project"],
]
const rows = 5 // how many commits fit on the screen

let current = 0
let top = 0 // the first commit on the screen
let status = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const options: Element[] = []
  // Only the commits on the screen.
  for (let i = top; i < top + rows; i++) {
    const [commit, author, message] = commits[i]
    options.push({
      key: commit,
      role: "option",
      label: message,
      description: `${author}, ${commit}`,
      selected: i === current,
      pos: i + 1,
      size: commits.length,
      actions: ["click"],
      bounds: { col: 0, row: i - top + 1, cols: 44, rows: 1 },
    })
  }
  return {
    root: {
      key: "root",
      role: "group",
      label: "Commit picker",
      children: [
        { key: "commits", role: "listbox", label: "Commits", children: options },
        { key: "status", role: "status", value: status },
      ],
    },
    focus: commits[current][0],
  }
}

function draw() {
  write("\x1b[H\x1b[J┌─ Commits ────────────────────────────────┐\r\n")
  for (let i = top; i < top + rows; i++) {
    const [commit, author, message] = commits[i]
    const marker = i === current ? ">" : " "
    write(`│ ${marker} ${commit} ${author} ${message.padEnd(26)} │\r\n`)
  }
  write("└──────────────────────────────────────────┘\r\n")
  write(status)
  if (client.wanted) client.publish(describe())
}

function move(to: number) {
  current = Math.max(0, Math.min(to, commits.length - 1))
  // Scrolls it into view.
  top = Math.max(current - rows + 1, Math.min(top, current))
}

function pick() {
  status = `Checked out ${commits[current][0]}`
}

function onKey(key: string) {
  if (key === "\x1b[A") move(current - 1) // Up
  else if (key === "\x1b[B") move(current + 1) // Down
  else if (key === "\x1b[H") move(0) // Home
  else if (key === "\x1b[F") move(commits.length - 1) // End
  else if (key === "\r") pick() // Enter
}

function onAction(action: Action) {
  move(commits.findIndex(([commit]) => commit === action.key))
  pick()
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "commits", write, onAction })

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
