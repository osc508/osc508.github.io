import { Client, type Element, type Role, type Tree } from "osc508"

type Note = { text: string; notes?: Note[] }

// The versions, with the newest one first. A note can have more notes under it.
const versions: { name: string; notes: Note[] }[] = [
  {
    name: "Version 2.1",
    notes: [
      { text: "Search looks inside attachments" },
      {
        text: "Sync is faster",
        notes: [{ text: "Only changed notes are sent" }, { text: "Photos wait for Wi-Fi" }],
      },
      { text: "Dark mode follows the system" },
    ],
  },
  {
    name: "Version 2.0",
    notes: [
      { text: "Notes can be pinned" },
      { text: "Notes can be exported", notes: [{ text: "As Markdown" }, { text: "As PDF" }] },
    ],
  },
]

let current = 0

// An element for text on the screen.
function part(role: Role, text: string, col: number, row: number): Element {
  return { role, label: text, bounds: { col, row, cols: text.length, rows: 1 } }
}

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const { name, notes } = versions[current]
  let row = 2
  // A list of notes. The notes under a note are a list inside its item.
  function list(notes: Note[], col: number): Element {
    const items = notes.map((note, i): Element => {
      const children = [part("text", note.text, col, row++)]
      if (note.notes) children.push(list(note.notes, col + 2))
      return { key: note.text, role: "listitem", pos: i + 1, size: notes.length, children }
    })
    return { role: "list", children: items }
  }
  const heading: Element = { ...part("heading", name, 0, 0), key: name, level: 1 }
  const children = [heading, list(notes, 2)]
  return {
    root: { key: "notes", role: "region", label: "Release Notes", children },
    focus: name,
  }
}

function draw() {
  const { name, notes } = versions[current]
  write(`\x1b[H\x1b[J\x1b[1m${name}\x1b[0m\r\n\r\n`)
  drawNotes(notes, "")
  if (client.wanted) client.publish(describe())
}

function drawNotes(notes: Note[], indent: string) {
  for (const note of notes) {
    write(`${indent}- ${note.text}\r\n`)
    drawNotes(note.notes ?? [], indent + "  ")
  }
}

function onKey(key: string) {
  if (key === "\x1b[C" && current < versions.length - 1) current++ // Right
  if (key === "\x1b[D" && current > 0) current-- // Left
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "release-notes", write })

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
