import { Client, type Action, type Tree } from "osc508"

const files = ["README.md", "package.json", "src/app.ts", "src/login.ts", "src/theme.ts"]

const checked = new Set(["package.json"])
let current = 0

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "files",
      role: "listbox",
      label: "Files to commit",
      children: files.map((file, i) => ({
        key: file,
        role: "option",
        label: file, // without the brackets around the x
        selected: i === current, // the option that the user is on
        checked: checked.has(file), // whether its box is ticked
        pos: i + 1,
        size: files.length,
        actions: ["click"],
        bounds: { col: 0, row: i + 1, cols: file.length + 6, rows: 1 },
      })),
    },
    focus: files[current],
  }
}

function draw() {
  write("\x1b[H\x1b[JFiles to commit\r\n")
  files.forEach((file, i) => {
    const marker = i === current ? ">" : " "
    const mark = checked.has(file) ? "x" : " "
    write(`${marker} [${mark}] ${file}\r\n`)
  })
  if (client.wanted) client.publish(describe())
}

function toggle(file: string) {
  if (!checked.delete(file)) checked.add(file)
}

function onKey(key: string) {
  if (key === " ") toggle(files[current])
  else if (key === "\x1b[A") current = Math.max(current - 1, 0) // Up
  else if (key === "\x1b[B") current = Math.min(current + 1, files.length - 1) // Down
}

function onAction(action: Action) {
  toggle(action.key)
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
