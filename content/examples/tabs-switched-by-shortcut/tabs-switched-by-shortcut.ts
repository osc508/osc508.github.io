import { Client, type Action, type Tree } from "osc508"

const tabs = ["Local branches", "Remotes", "Tags"]
const cols = [0, 17, 27] // where each tab starts on the screen
const items = [
  ["main", "login-redirect", "dark-mode"],
  ["origin", "upstream"],
  ["v1.0.0", "v1.1.0", "v2.0.0"],
]

let tab = 0
const current = [0, 0, 0] // the item that the user is on in each tab

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "group",
      label: "Repository",
      children: [
        {
          key: "tabs",
          role: "tablist",
          label: "Branches",
          children: tabs.map((name, i) => ({
            key: `tab ${i}`,
            role: "tab",
            label: name,
            selected: i === tab,
            pos: i + 1,
            size: tabs.length,
            actions: ["click"],
            bounds: { col: cols[i], row: 0, cols: name.length + 2, rows: 1 },
          })),
        },
        {
          // The list has the tab's name, because the focus never goes to the tab.
          key: tabs[tab],
          role: "listbox",
          label: tabs[tab],
          children: items[tab].map((item, i) => ({
            key: item,
            role: "option",
            label: item,
            selected: i === current[tab],
            pos: i + 1,
            size: items[tab].length,
            actions: ["click"],
            bounds: { col: 0, row: i + 2, cols: item.length + 2, rows: 1 },
          })),
        },
      ],
    },
    focus: items[tab][current[tab]],
  }
}

function draw() {
  write("\x1b[H\x1b[J")
  tabs.forEach((name, i) => {
    const style = i === tab ? "\x1b[7m" : ""
    write(`\x1b[1;${cols[i] + 1}H${style} ${name} \x1b[0m`)
  })
  write("\r\n")
  items[tab].forEach((item, i) => {
    write(`\r\n${i === current[tab] ? ">" : " "} ${item}`)
  })
  if (client.wanted) client.publish(describe())
}

function onKey(key: string) {
  const last = items[tab].length - 1
  if (key === "[") tab = (tab + tabs.length - 1) % tabs.length
  else if (key === "]") tab = (tab + 1) % tabs.length
  else if (key === "\x1b[A") current[tab] = Math.max(current[tab] - 1, 0) // Up
  else if (key === "\x1b[B") current[tab] = Math.min(current[tab] + 1, last) // Down
}

function onAction(action: Action) {
  if (action.key.startsWith("tab ")) tab = Number(action.key.slice(4))
  else if (items[tab].includes(action.key)) current[tab] = items[tab].indexOf(action.key)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "branches", write, onAction })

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
