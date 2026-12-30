import { Client, type Action, type Element, type Tree } from "osc508"

const items = ["File", "Folder", "Link"]

let item = -1 // the current one in the menu, or -1 when it's closed
let status = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const children: Element[] = [
    {
      key: "new",
      role: "button",
      label: "New",
      expanded: item >= 0,
      controls: item >= 0 ? ["menu"] : undefined,
      actions: ["click"],
      bounds: { col: 0, row: 0, cols: 9, rows: 1 },
    },
  ]
  if (item >= 0) {
    children.push({
      key: "menu",
      role: "menu",
      label: "New",
      actions: ["dismiss"],
      bounds: { col: 0, row: 1, cols: 12, rows: items.length + 2 },
      children: items.map((label, i) => ({
        key: label,
        role: "menuitem",
        label,
        pos: i + 1,
        size: items.length,
        actions: ["click"],
        bounds: { col: 1, row: i + 2, cols: 10, rows: 1 },
      })),
    })
  }
  children.push({ key: "status", role: "status", value: status })
  return {
    root: { key: "root", role: "group", label: "File manager", children },
    focus: item >= 0 ? items[item] : "new",
  }
}

function draw() {
  write(`\x1b[H\x1b[J${highlight("[ New v ]", item < 0)}`)
  drawAt(0, 7, status)
  if (item >= 0) {
    drawAt(0, 1, "┌──────────┐")
    items.forEach((label, i) => {
      drawAt(0, i + 2, `│${highlight(` ${label.padEnd(9)}`, i === item)}│`)
    })
    drawAt(0, items.length + 2, "└──────────┘")
  }
  // Leaves the terminal's own cursor on the current item, although it's hidden.
  drawAt(2, item >= 0 ? item + 2 : 0, "")
  if (client.wanted) client.publish(describe())
}

function highlight(text: string, isCurrent: boolean) {
  return isCurrent ? `\x1b[7m${text}\x1b[0m` : text
}

function drawAt(col: number, row: number, text: string) {
  write(`\x1b[${row + 1};${col + 1}H${text}`)
}

function openMenu(index: number) {
  item = index
  status = ""
}

function choose() {
  status = `${items[item]} created`
  item = -1 // closes the menu, which moves the focus back to the button
}

function onKey(key: string) {
  if (item < 0) {
    if (["\r", " ", "\x1b[B"].includes(key)) openMenu(0) // Enter, Space and Down
    else if (key === "\x1b[A") openMenu(items.length - 1) // Up
  } else if (key === "\x1b[A") item = (item + items.length - 1) % items.length // Up
  else if (key === "\x1b[B") item = (item + 1) % items.length // Down
  else if (key === "\r" || key === " ") choose() // Enter and Space
  else if (key === "\x1b") item = -1 // Escape
}

function onAction(action: Action) {
  if (action.name === "dismiss") {
    item = -1
  } else if (action.key === "new") {
    if (item < 0) openMenu(0)
    else item = -1
  } else {
    item = items.indexOf(action.key)
    choose()
  }
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "files", write, onAction })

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
