import { Client, type Action, type Tree } from "osc508"

const tabs = ["General", "Display", "Sound"]
const cols = [0, 10, 20] // where each tab starts on the screen
const options = [
  ["Save when I leave", "Check spelling"],
  ["Line numbers", "Wrap long lines"],
  ["Ring the bell", "Typing sounds"],
]

let tab = 0
let focus = "General" // a tab or an option
const checked = new Set(["Save when I leave", "Line numbers"])

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "group",
      label: "Notebook",
      children: [
        {
          key: "tabs",
          role: "tablist",
          label: "Settings",
          children: tabs.map((name, i) => ({
            key: name,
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
          // Only the panel that's on the screen is in the tree.
          key: `panel ${tab}`,
          role: "tabpanel",
          label: tabs[tab],
          children: options[tab].map((option, i) => ({
            key: option,
            role: "checkbox",
            label: option,
            checked: checked.has(option),
            actions: ["click"],
            bounds: { col: 0, row: i + 2, cols: option.length + 4, rows: 1 },
          })),
        },
      ],
    },
    focus,
  }
}

function draw() {
  write("\x1b[H\x1b[J")
  tabs.forEach((name, i) => {
    const text = i === tab ? `[${name}]` : ` ${name} `
    write(`\x1b[1;${cols[i] + 1}H${style(name)}${text}\x1b[0m`)
  })
  write("\r\n")
  for (const option of options[tab]) {
    const mark = checked.has(option) ? "x" : " "
    write(`\r\n${style(option)}[${mark}] ${option}\x1b[0m`)
  }
  if (client.wanted) client.publish(describe())
}

function style(key: string) {
  return key === focus ? "\x1b[7m" : ""
}

function onKey(key: string) {
  const onTabs = tabs.includes(focus)
  if (key === "\t") move(1)
  else if (key === "\x1b[Z") move(-1) // Shift+Tab
  else if (key === "\x1b[D" && onTabs) show(tab - 1) // Left
  else if (key === "\x1b[C" && onTabs) show(tab + 1) // Right
  else if (key === " " && !onTabs) toggle()
}

function move(step: number) {
  const stops = [tabs[tab], ...options[tab]]
  focus = stops[(stops.indexOf(focus) + step + stops.length) % stops.length]
}

function show(i: number) {
  tab = (i + tabs.length) % tabs.length
  focus = tabs[tab]
}

function toggle() {
  if (!checked.delete(focus)) checked.add(focus)
}

function onAction(action: Action) {
  if (tabs.includes(action.key)) {
    show(tabs.indexOf(action.key))
  } else if (options[tab].includes(action.key)) {
    focus = action.key
    toggle()
  }
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "settings", write, onAction })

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
