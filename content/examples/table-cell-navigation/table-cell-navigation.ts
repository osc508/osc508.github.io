import { Client, type Action, type Element, type Tree } from "osc508"

const columns = ["Name", "Email", "City", "Orders"]
const widths = [11, 18, 8, 6]
const customers = [
  ["Ada Berg", "ada@example.com", "Oslo", "12"],
  ["Kim Lee", "kim@example.com", "Seoul", "3"],
  ["Noor Khan", "noor@example.com", "Lahore", "27"],
  ["Sam Cole", "sam@example.com", "Leeds", "8"],
  ["Tove Lind", "tove@example.com", "Umea", "1"],
]

let row = 0 // the current cell, without counting the headers
let col = 0

const keyOf = (r: number, c: number) => `${customers[r][0]} ${columns[c]}`

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const headers = columns.map((label, col): Element => ({ key: label, role: "columnheader", label, row: 0, col }))
  const rows = customers.map((customer, r): Element => {
    let x = 2
    const cells = customer.map((label, c): Element => {
      const bounds = { col: x, row: r + 2, cols: widths[c], rows: 1 }
      x += widths[c]
      return {
        key: keyOf(r, c),
        role: c === 0 ? "rowheader" : "gridcell",
        label,
        selected: r === row && c === col,
        row: r + 1, // the headers are row 0
        col: c,
        actions: ["click"],
        bounds,
      }
    })
    return { key: customer[0], role: "row", row: r + 1, children: cells }
  })
  return {
    root: {
      key: "root",
      role: "group",
      label: "Database viewer",
      children: [
        {
          key: "customers",
          role: "grid",
          label: "Customers",
          rows: customers.length + 1, // with the headers
          cols: columns.length,
          children: [{ key: "headers", role: "row", row: 0, children: headers }, ...rows],
        },
      ],
    },
    focus: keyOf(row, col),
  }
}

function draw() {
  write("\x1b[H\x1b[J┌─ Customers ─────────────────────────────────┐\r\n")
  write(line(columns))
  customers.forEach((customer, r) => write(line(customer, r === row ? col : undefined)))
  write("└─────────────────────────────────────────────┘\r\n")
  if (client.wanted) client.publish(describe())
}

function line(cells: string[], current?: number) {
  const texts = cells.map((text, c) => {
    const padded = text.padEnd(widths[c])
    return c === current ? `\x1b[7m${padded}\x1b[0m` : padded
  })
  return `│ ${texts.join("")} │\r\n`
}

function move(toRow: number, toCol: number) {
  row = Math.max(0, Math.min(toRow, customers.length - 1))
  col = Math.max(0, Math.min(toCol, columns.length - 1))
}

function onKey(key: string) {
  if (key === "\x1b[A") move(row - 1, col) // Up
  else if (key === "\x1b[B") move(row + 1, col) // Down
  else if (key === "\x1b[C") move(row, col + 1) // Right
  else if (key === "\x1b[D") move(row, col - 1) // Left
  else if (key === "\x1b[H") move(row, 0) // Home
  else if (key === "\x1b[F") move(row, columns.length - 1) // End
}

function onAction(action: Action) {
  customers.forEach((_, r) =>
    columns.forEach((_, c) => {
      if (keyOf(r, c) === action.key) move(r, c)
    }),
  )
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "customers", write, onAction })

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
