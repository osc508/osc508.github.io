import { Client, type Action, type Element, type Tree } from "osc508"

const columns = ["Name", "PID", "CPU", "Memory"]
const processes = [
  ["node", "4812", "38.2%", "512 MB"],
  ["postgres", "917", "12.5%", "264 MB"],
  ["redis-server", "933", "4.1%", "38 MB"],
  ["nginx", "1204", "2.7%", "19 MB"],
  ["python3", "5530", "1.9%", "141 MB"],
  ["sshd", "702", "0.3%", "8 MB"],
  ["cron", "688", "0.1%", "3 MB"],
  ["bash", "5127", "0.0%", "6 MB"],
]
const rows = 5 // how many processes fit on the screen

let current = 0
let top = 0 // the first process on the screen

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const headers = columns.map((label, col): Element => ({ key: label, role: "columnheader", label, row: 0, col }))
  const children: Element[] = [{ key: "headers", role: "row", row: 0, children: headers }]
  // Only the processes on the screen.
  for (let i = top; i < top + rows; i++) {
    const [name, pid, cpu, memory] = processes[i]
    children.push({
      key: pid,
      role: "row",
      label: name,
      description: `PID ${pid}, CPU ${cpu}, memory ${memory}`,
      selected: i === current,
      pos: i + 1,
      size: processes.length,
      row: i + 1,
      actions: ["click"],
      bounds: { col: 0, row: i - top + 2, cols: 42, rows: 1 },
      children: processes[i].map((label, col) => ({
        key: `${pid} ${columns[col]}`,
        role: col === 0 ? "rowheader" : "gridcell",
        label,
        row: i + 1,
        col,
      })),
    })
  }
  return {
    root: {
      key: "root",
      role: "group",
      label: "Process viewer",
      children: [
        {
          key: "processes",
          role: "grid",
          label: "Processes",
          rows: processes.length + 1, // with the headers
          cols: columns.length,
          children,
        },
      ],
    },
    focus: processes[current][1],
  }
}

function draw() {
  write("\x1b[H\x1b[J┌─ Processes ────────────────────────────┐\r\n")
  write(line(" ", columns))
  for (let i = top; i < top + rows; i++) write(line(i === current ? ">" : " ", processes[i]))
  write("└────────────────────────────────────────┘\r\n")
  if (client.wanted) client.publish(describe())
}

function line(marker: string, [name, pid, cpu, memory]: string[]) {
  return `│ ${marker} ${name.padEnd(14)}${pid.padStart(6)}${cpu.padStart(7)}${memory.padStart(8)}  │\r\n`
}

function move(to: number) {
  current = Math.max(0, Math.min(to, processes.length - 1))
  // Scrolls it into view.
  top = Math.max(current - rows + 1, Math.min(top, current))
}

function onKey(key: string) {
  if (key === "\x1b[A") move(current - 1) // Up
  else if (key === "\x1b[B") move(current + 1) // Down
  else if (key === "\x1b[H") move(0) // Home
  else if (key === "\x1b[F") move(processes.length - 1) // End
}

function onAction(action: Action) {
  move(processes.findIndex(([, pid]) => pid === action.key))
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "processes", write, onAction })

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
