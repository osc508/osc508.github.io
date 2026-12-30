import { Client, type Action, type Element, type Role, type Tree } from "osc508"

const menus = [
  { label: "File", items: ["Open", "Rename", "Delete"] },
  { label: "Edit", items: ["Cut", "Copy", "Paste"] },
  { label: "View", items: ["Hidden Files", "Sort By Name", "Sort By Size"] },
]

let menu = 0 // the current one
let item = -1 // the current one in the open menu, or -1 when it's closed
let hiddenFiles = false
let sort = "Sort By Name"
let status = ""

// Items that turn on and off have a role of their own, and so do items that
// belong together, where only one is on at a time.
function roleOf(label: string): Role {
  if (label === "Hidden Files") return "menuitemcheckbox"
  return label.startsWith("Sort") ? "menuitemradio" : "menuitem"
}

function isChecked(label: string) {
  if (roleOf(label) === "menuitem") return undefined
  return label === "Hidden Files" ? hiddenFiles : label === sort
}

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const { label, items } = menus[menu]
  const children: Element[] = [
    {
      key: "menubar",
      role: "menubar",
      label: "Main menu",
      children: menus.map(({ label }, i) => ({
        key: label,
        role: "menuitem",
        label,
        expanded: i === menu && item >= 0,
        controls: i === menu && item >= 0 ? [`${label} menu`] : undefined,
        pos: i + 1,
        size: menus.length,
        actions: ["click"],
        bounds: { col: i * 6, row: 0, cols: 6, rows: 1 },
      })),
    },
  ]
  if (item >= 0) {
    children.push({
      key: `${label} menu`,
      role: "menu",
      label,
      actions: ["dismiss"],
      bounds: { col: menu * 6, row: 1, cols: 20, rows: items.length + 2 },
      children: items.map((label, i) => ({
        key: label,
        role: roleOf(label),
        label,
        checked: isChecked(label),
        pos: i + 1,
        size: items.length,
        actions: ["click"],
        bounds: { col: menu * 6 + 1, row: i + 2, cols: 18, rows: 1 },
      })),
    })
  }
  children.push({ key: "status", role: "status", value: status })
  return {
    root: { key: "root", role: "group", label: "File manager", children },
    focus: item >= 0 ? items[item] : label,
  }
}

function draw() {
  write("\x1b[H\x1b[J")
  menus.forEach(({ label }, i) => write(highlight(` ${label} `, i === menu)))
  drawAt(0, 7, status)
  if (item >= 0) {
    const col = menu * 6
    const { items } = menus[menu]
    drawAt(col, 1, `┌${"─".repeat(18)}┐`)
    items.forEach((label, i) => {
      const mark = isChecked(label) ? "*" : " "
      const text = highlight(` ${mark} ${label.padEnd(15)}`, i === item)
      drawAt(col, i + 2, `│${text}│`)
    })
    drawAt(col, items.length + 2, `└${"─".repeat(18)}┘`)
  }
  // Leaves the terminal's own cursor on the current item, although it's hidden.
  drawAt(menu * 6 + 1, item >= 0 ? item + 2 : 0, "")
  if (client.wanted) client.publish(describe())
}

function highlight(text: string, isCurrent: boolean) {
  return isCurrent ? `\x1b[7m${text}\x1b[0m` : text
}

function drawAt(col: number, row: number, text: string) {
  write(`\x1b[${row + 1};${col + 1}H${text}`)
}

// Up and down. In a closed menu, down opens it on the first item and up on the last.
function moveItem(step: number) {
  const { length } = menus[menu].items
  if (item < 0) item = step > 0 ? 0 : length - 1
  else item = (item + step + length) % length
  status = ""
}

// Left and right. An open menu closes, and the one beside it opens.
function moveMenu(step: number) {
  menu = (menu + step + menus.length) % menus.length
  if (item >= 0) item = 0
}

function choose() {
  const label = menus[menu].items[item]
  const role = roleOf(label)
  if (role === "menuitemcheckbox") hiddenFiles = !hiddenFiles
  if (role === "menuitemradio") sort = label
  if (role === "menuitem") status = `${label} chosen`
  else status = `${label} ${isChecked(label) ? "on" : "off"}`
  item = -1 // closes the menu
}

function onKey(key: string) {
  if (key === "\x1b[A") moveItem(-1) // Up
  else if (key === "\x1b[B") moveItem(1) // Down
  else if (key === "\x1b[C") moveMenu(1) // Right
  else if (key === "\x1b[D") moveMenu(-1) // Left
  else if (key === "\x1b") item = -1 // Escape
  else if (key === "\r" || key === " ") item < 0 ? moveItem(1) : choose() // Enter and Space
}

function onAction(action: Action) {
  const index = menus.findIndex(({ label }) => label === action.key)
  if (action.name === "dismiss") {
    item = -1
  } else if (index >= 0) {
    const isOpen = item >= 0 && index === menu
    menu = index
    item = isOpen ? -1 : 0
  } else {
    item = menus[menu].items.indexOf(action.key)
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
