import { Client, type Action, type Tree } from "osc508"

const options = ["Typical", "Minimal", "Custom"]

let checked = 0
let onButton = false // or else the focus is on the checked option
let status = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "group",
      label: "Installer",
      children: [
        {
          key: "type",
          role: "radiogroup",
          label: "Install type",
          children: options.map((option, i) => ({
            key: option,
            role: "radio",
            label: option, // without the brackets around the *
            checked: i === checked,
            pos: i + 1,
            size: options.length,
            actions: ["click"],
            bounds: { col: 0, row: i + 1, cols: option.length + 4, rows: 1 },
          })),
        },
        {
          key: "next",
          role: "button",
          label: "Next",
          actions: ["click"],
          bounds: { col: 0, row: 5, cols: 8, rows: 1 },
        },
        { key: "status", role: "status", value: status },
      ],
    },
    focus: onButton ? "next" : options[checked],
  }
}

function draw() {
  write("\x1b[H\x1b[JInstall type\r\n")
  options.forEach((option, i) => {
    const style = i === checked && !onButton ? "\x1b[7m" : ""
    write(`${style}(${i === checked ? "*" : " "}) ${option}\x1b[0m\r\n`)
  })
  write(`\r\n${onButton ? "\x1b[7m" : ""}[ Next ]\x1b[0m\r\n\r\n${status}`)
  write(`\x1b[${onButton ? 6 : checked + 2};2H`) // the hidden cursor follows the focus
  if (client.wanted) client.publish(describe())
}

function check(i: number) {
  checked = i
  onButton = false
  status = ""
}

function next() {
  // A real program would go to the next step.
  status = `Chosen: ${options[checked]}`
}

// Space does nothing on an option, because the one with the focus is always checked.
function press(key: string) {
  if (key === "\t" || key === "\x1b[Z") {
    onButton = !onButton // Tab and Shift+Tab
  } else if (onButton) {
    if (key === " " || key === "\r") next() // Space and Enter
  } else if (key === "\x1b[A" || key === "\x1b[D") {
    check((checked + options.length - 1) % options.length) // Up and Left
  } else if (key === "\x1b[B" || key === "\x1b[C") {
    check((checked + 1) % options.length) // Down and Right
  }
}

function onAction(action: Action) {
  if (action.key === "next") next()
  else check(options.indexOf(action.key))
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "installer", write, onAction })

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
    press(data)
  }
  draw()
})
