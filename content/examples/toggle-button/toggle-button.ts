import { Client, type Action, type Tree } from "osc508"

const styles = ["Bold", "Italic", "Underline"]

const on = new Set(["Bold"])
let focus = 0

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  let col = 0
  return {
    root: {
      key: "formatting",
      role: "group",
      label: "Formatting",
      children: styles.map((style) => {
        const cols = style.length + 4
        const bounds = { col, row: 1, cols, rows: 1 }
        col += cols + 1
        return {
          key: style,
          role: "button",
          label: style, // without the asterisks
          pressed: on.has(style), // also when it's false
          actions: ["click"],
          bounds,
        }
      }),
    },
    focus: styles[focus],
  }
}

function draw() {
  write("\x1b[H\x1b[JFormatting\r\n")
  styles.forEach((style, i) => {
    const colour = i === focus ? "\x1b[7m" : ""
    const mark = on.has(style) ? "*" : " "
    write(`${colour}[${mark}${style}${mark}]\x1b[0m `)
  })
  if (client.wanted) client.publish(describe())
}

function toggle(style: string) {
  if (!on.delete(style)) on.add(style)
}

function onKey(key: string) {
  if (key === " " || key === "\r") {
    toggle(styles[focus])
  } else if (key === "\t") {
    focus = (focus + 1) % styles.length
  } else if (key === "\x1b[Z") {
    focus = (focus + styles.length - 1) % styles.length // Shift+Tab
  }
}

function onAction(action: Action) {
  toggle(action.key)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "formatting", write, onAction })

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
