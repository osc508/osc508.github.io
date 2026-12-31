import { Client, type Action, type Element, type Tree } from "osc508"

const buttons = ["Done", "Move up", "Move down"]
const tasks = ["Water the plants", "Call Sam", "Book a train"]
const done = new Set(["Call Sam"])

let task = 0 // the current one in the list
let button = 0 // the one in the toolbar that Tab goes to
let inToolbar = false

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  let col = 0
  const toolbar = buttons.map((label): Element => {
    const cols = label.length + 4
    const bounds = { col, row: 0, cols, rows: 1 }
    col += cols + 1
    return {
      key: label,
      role: "button",
      label,
      pressed: label === "Done" ? done.has(tasks[task]) : undefined,
      disabled: !isEnabled(label),
      actions: isEnabled(label) ? ["click"] : [],
      bounds,
    }
  })
  const options = tasks.map((label, i): Element => ({
    key: label,
    role: "option",
    label,
    selected: i === task,
    checked: done.has(label),
    pos: i + 1,
    size: tasks.length,
    actions: ["click"],
    bounds: { col: 0, row: i + 2, cols: label.length + 6, rows: 1 },
  }))
  return {
    root: {
      key: "root",
      role: "group",
      label: "To do",
      children: [
        { key: "toolbar", role: "toolbar", label: "Task", children: toolbar },
        { key: "tasks", role: "listbox", label: "Tasks", children: options },
      ],
    },
    focus: inToolbar ? buttons[button] : tasks[task],
  }
}

function draw() {
  write("\x1b[H\x1b[J")
  buttons.forEach((label, i) => {
    const colour = isEnabled(label) ? "" : "\x1b[2m"
    const highlight = inToolbar && i === button ? "\x1b[7m" : ""
    const mark = label === "Done" && done.has(tasks[task]) ? "*" : " "
    write(`${colour}${highlight}[${mark}${label}${mark}]\x1b[0m `)
  })
  write("\r\n\r\n")
  tasks.forEach((label, i) => {
    const highlight = !inToolbar && i === task ? "\x1b[7m" : ""
    const marker = i === task ? ">" : " "
    write(`${highlight}${marker} [${done.has(label) ? "x" : " "}] ${label}\x1b[0m\r\n`)
  })
  if (client.wanted) client.publish(describe())
}

// The first task can't move up, and the last one can't move down.
function isEnabled(label: string) {
  if (label === "Move up") return task > 0
  if (label === "Move down") return task < tasks.length - 1
  return true
}

function press(label: string) {
  if (!isEnabled(label)) return
  const name = tasks[task]
  if (label === "Done") {
    if (!done.delete(name)) done.add(name)
  } else {
    tasks.splice(task, 1)
    task += label === "Move up" ? -1 : 1
    tasks.splice(task, 0, name)
    // The focus is still on the button, so nothing else says where the task went.
    client.announce(`${name}, ${task + 1} of ${tasks.length}`)
  }
}

function onKey(key: string) {
  if (key === "\t" || key === "\x1b[Z") {
    inToolbar = !inToolbar // Tab and Shift+Tab
  } else if (inToolbar) {
    if (key === " " || key === "\r") press(buttons[button])
    else if (key === "\x1b[D") button = Math.max(button - 1, 0) // Left
    else if (key === "\x1b[C") button = Math.min(button + 1, buttons.length - 1) // Right
    else if (/^\x1b\[(H|1~)$/.test(key)) button = 0 // Home
    else if (/^\x1b\[(F|4~)$/.test(key)) button = buttons.length - 1 // End
  } else {
    if (key === "\x1b[A") task = Math.max(task - 1, 0) // Up
    else if (key === "\x1b[B") task = Math.min(task + 1, tasks.length - 1) // Down
  }
}

function onAction(action: Action) {
  if (tasks.includes(action.key)) {
    task = tasks.indexOf(action.key)
    inToolbar = false
  } else {
    press(action.key)
  }
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "tasks", write, onAction })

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
