import { Client, type Action, type Tree } from "osc508"

const sliders = ["Master", "Music", "Effects"]
const step = 5
const width = 35

const volume: Record<string, number> = { Master: 80, Music: 50, Effects: 65 }
let focus = 0

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "mixer",
      role: "group",
      label: "Volume",
      children: sliders.map((name, i) => ({
        key: name,
        role: "slider",
        label: name, // without the number
        num: volume[name],
        min: 0,
        max: 100,
        step,
        actions: ["increment", "decrement"],
        bounds: { col: 0, row: i + 1, cols: width, rows: 1 },
      })),
    },
    focus: sliders[focus],
  }
}

function draw() {
  write("\x1b[H\x1b[JVolume\r\n")
  sliders.forEach((name, i) => {
    const style = i === focus ? "\x1b[7m" : ""
    const filled = Math.floor(volume[name] / step)
    const bar = "=".repeat(filled) + "O" + "-".repeat(20 - filled)
    write(`${style}${name.padEnd(9)}${bar} ${`${volume[name]}`.padStart(3)}%\x1b[0m\r\n`)
  })
  if (client.wanted) client.publish(describe())
}

function change(name: string, number: number) {
  volume[name] = Math.max(0, Math.min(100, number))
}

function onKey(key: string) {
  const name = sliders[focus]
  if (key === "\x1b[C" || key === "\x1b[A") {
    change(name, volume[name] + step) // Right and Up
  } else if (key === "\x1b[D" || key === "\x1b[B") {
    change(name, volume[name] - step) // Left and Down
  } else if (key === "\x1b[H" || key === "\x1b[1~") {
    change(name, 0) // Home
  } else if (key === "\x1b[F" || key === "\x1b[4~") {
    change(name, 100) // End
  } else if (key === "\t") {
    focus = (focus + 1) % sliders.length
  } else if (key === "\x1b[Z") {
    focus = (focus + sliders.length - 1) % sliders.length // Shift+Tab
  }
}

function onAction(action: Action) {
  change(action.key, volume[action.key] + (action.name === "increment" ? step : -step))
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "mixer", write, onAction })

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
