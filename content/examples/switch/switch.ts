import { Client, type Action, type Tree } from "osc508"

const settings = ["Line numbers", "Word wrap", "Autosave"]
const width = 23

const on = new Set(["Line numbers"])
let focus = 0

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "settings",
      role: "group",
      label: "Settings",
      children: settings.map((setting, i) => ({
        key: setting,
        role: "switch",
        label: setting, // without "On" or "Off"
        checked: on.has(setting),
        actions: ["click"],
        bounds: { col: 0, row: i + 1, cols: width, rows: 1 },
      })),
    },
    focus: settings[focus],
  }
}

function draw() {
  write("\x1b[H\x1b[JSettings\r\n")
  settings.forEach((setting, i) => {
    const style = i === focus ? "\x1b[7m" : ""
    const state = on.has(setting) ? "(  O) On " : "(O  ) Off"
    write(`${style}${setting.padEnd(14)}${state}\x1b[0m\r\n`)
  })
  if (client.wanted) client.publish(describe())
}

function toggle(setting: string) {
  if (!on.delete(setting)) on.add(setting)
}

function onKey(key: string) {
  if (key === " " || key === "\r") {
    toggle(settings[focus])
  } else if (key === "\t") {
    focus = (focus + 1) % settings.length
  } else if (key === "\x1b[Z") {
    focus = (focus + settings.length - 1) % settings.length // Shift+Tab
  }
}

function onAction(action: Action) {
  toggle(action.key)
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
