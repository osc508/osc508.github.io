import { Client, type Action, type Tree } from "osc508"

const options = ["Follow redirects", "Verify certificates", "Send cookies", "Use a proxy"]

const checked = new Set(["Follow redirects", "Verify certificates"])
let focus = 0

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "request",
      role: "group",
      label: "Request options",
      children: options.map((option, i) => ({
        key: option,
        role: "checkbox",
        label: option, // without the brackets around the x
        checked: checked.has(option),
        actions: ["click"],
        bounds: { col: 0, row: i + 1, cols: option.length + 4, rows: 1 },
      })),
    },
    focus: options[focus],
  }
}

function draw() {
  write("\x1b[H\x1b[JRequest options\r\n")
  options.forEach((option, i) => {
    const style = i === focus ? "\x1b[7m" : ""
    const mark = checked.has(option) ? "x" : " "
    write(`${style}[${mark}] ${option}\x1b[0m\r\n`)
  })
  if (client.wanted) client.publish(describe())
}

function toggle(option: string) {
  if (!checked.delete(option)) checked.add(option)
}

function onKey(key: string) {
  if (key === " ") {
    toggle(options[focus])
  } else if (key === "\t") {
    focus = (focus + 1) % options.length
  } else if (key === "\x1b[Z") {
    focus = (focus + options.length - 1) % options.length // Shift+Tab
  }
}

function onAction(action: Action) {
  toggle(action.key)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "request", write, onAction })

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
