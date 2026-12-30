import { Client, type Action, type Element, type Tree } from "osc508"

const sections = new Map([
  ["Appearance", ["Dark theme", "Compact rows"]],
  ["Editor", ["Word wrap", "Line numbers"]],
  ["Privacy", ["Crash reports", "Usage statistics"]],
])

const on = new Set(["Word wrap"]) // the settings that are on, and the sections that are open
let focus = "Appearance"

// What's on the screen: the headings, and the settings in open sections.
function rows(): string[] {
  return [...sections].flatMap(([section, settings]) =>
    on.has(section) ? [section, ...settings] : [section],
  )
}

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const children: Element[] = []
  for (const [section, settings] of sections) {
    const isOpen = on.has(section)
    const panel = `${section} settings`
    const button: Element = {
      key: section,
      role: "button",
      label: section, // without the arrow in front of it
      expanded: isOpen,
      controls: isOpen ? [panel] : [],
      actions: ["click", isOpen ? "collapse" : "expand"],
      bounds: { col: 0, row: rows().indexOf(section) + 1, cols: section.length + 2, rows: 1 },
    }
    children.push({ key: `${section} heading`, role: "heading", level: 1, children: [button] })
    if (isOpen) {
      children.push({
        key: panel,
        role: "region",
        label: section,
        children: settings.map(describeSetting),
      })
    }
  }
  return {
    root: { key: "root", role: "group", label: "Settings", children },
    focus,
  }
}

function describeSetting(setting: string): Element {
  return {
    key: setting,
    role: "checkbox",
    label: setting,
    checked: on.has(setting),
    actions: ["click"],
    bounds: { col: 2, row: rows().indexOf(setting) + 1, cols: setting.length + 4, rows: 1 },
  }
}

function draw() {
  write("\x1b[H\x1b[JSettings\r\n")
  for (const row of rows()) {
    const isSection = sections.has(row)
    const mark = isSection ? (on.has(row) ? "▾" : "▸") : on.has(row) ? "[x]" : "[ ]"
    const style = row === focus ? "\x1b[7m" : ""
    write(`${isSection ? "" : "  "}${style}${mark} ${row}\x1b[0m\r\n`)
  }
  if (client.wanted) client.publish(describe())
}

function move(step: number) {
  const shown = rows()
  focus = shown[(shown.indexOf(focus) + step + shown.length) % shown.length]
}

// Opens or closes a section, or changes a setting.
function toggle(key: string) {
  if (!on.delete(key)) on.add(key)
}

function onKey(key: string) {
  if (key === " " || (key === "\r" && sections.has(focus))) {
    toggle(focus) // Space and Enter
  } else if (key === "\t") {
    move(1)
  } else if (key === "\x1b[Z") {
    move(-1) // Shift+Tab
  }
}

function onAction(action: Action) {
  focus = action.key
  if (action.name === "click") toggle(focus)
  else if (action.name === "expand") on.add(focus)
  else on.delete(focus)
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
