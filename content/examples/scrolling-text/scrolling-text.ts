import { Client, type Action, type Tree } from "osc508"

// The start of The Raven, by Edgar Allan Poe
const poem = [
  "Once upon a midnight dreary, while I pondered, weak and weary,",
  "Over many a quaint and curious volume of forgotten lore—",
  "While I nodded, nearly napping, suddenly there came a tapping,",
  "As of some one gently rapping, rapping at my chamber door.",
  "“’Tis some visitor,” I muttered, “tapping at my chamber door—",
  "Only this and nothing more.”",
  "Ah, distinctly I remember it was in the bleak December;",
  "And each separate dying ember wrought its ghost upon the floor.",
  "Eagerly I wished the morrow;—vainly I had sought to borrow",
  "From my books surcease of sorrow—sorrow for the lost Lenore—",
  "For the rare and radiant maiden whom the angels name Lenore—",
  "Nameless here for evermore.",
  "And the silken, sad, uncertain rustling of each purple curtain",
  "Thrilled me—filled me with fantastic terrors never felt before;",
  "So that now, to still the beating of my heart, I stood repeating",
  "“’Tis some visitor entreating entrance at my chamber door—",
  "Some late visitor entreating entrance at my chamber door;—",
  "This it is and nothing more.”",
  "Presently my soul grew stronger; hesitating then no longer,",
  "“Sir,” said I, “or Madam, truly your forgiveness I implore;",
  "But the fact is I was napping, and so gently you came rapping,",
  "And so faintly you came tapping, tapping at my chamber door,",
  "That I scarce was sure I heard you”—here I opened wide the door;—",
  "Darkness there and nothing more.",
]
const rows = 8 // how many lines fit on the screen
const width = 66
const last = poem.length - rows // the furthest that it scrolls

let top = 0 // the first line on the screen
let current = 0 // the line that the user is on

// Describes the whole poem to screen readers, with the lines that are out of view.
function describe(): Tree {
  return {
    root: {
      key: "root",
      role: "region",
      label: "The Raven",
      description: `Lines ${top + 1} to ${top + rows} of ${poem.length}`,
      actions: ["scroll_up", "scroll_down"],
      bounds: { col: 0, row: 0, cols: width, rows },
      children: poem.map((line, i) => ({
        key: `line ${i + 1}`,
        role: "text",
        label: line,
        actions: ["scroll_into_view"],
        // Only a line that's on the screen has a place there.
        ...(i >= top && i < top + rows && { bounds: { col: 0, row: i - top, cols: width, rows: 1 } }),
      })),
    },
    focus: `line ${current + 1}`,
  }
}

function draw() {
  write("\x1b[H\x1b[J")
  for (let i = top; i < top + rows; i++) {
    write(`${i === current ? "\x1b[7m" : ""}${poem[i]}\x1b[0m\r\n`)
  }
  if (client.wanted) client.publish(describe())
}

// Scrolls as little as it takes to show a line.
function show(line: number) {
  top = Math.max(line - rows + 1, Math.min(top, line))
}

// Moves the focus this many lines, and scrolls if the new one isn't on the screen.
function move(lines: number) {
  current = Math.max(0, Math.min(current + lines, poem.length - 1))
  show(current)
}

// Scrolls this many lines, and keeps the focus on the screen.
function scroll(lines: number) {
  top = Math.max(0, Math.min(top + lines, last))
  current = Math.max(top, Math.min(current, top + rows - 1))
}

function onKey(key: string) {
  if (key === "\x1b[A") move(-1) // Up
  else if (key === "\x1b[B") move(1) // Down
  else if (key === "\x1b[5~") move(-rows) // Page Up
  else if (key === "\x1b[6~") move(rows) // Page Down
  else if (key === "\x1b[H") move(-poem.length) // Home
  else if (key === "\x1b[F") move(poem.length) // End
}

function onAction(action: Action) {
  // A screen reader has got to this line. The focus stays where it is.
  if (action.name === "scroll_into_view") show(Number(action.key.replace("line ", "")) - 1)
  else scroll(action.name === "scroll_up" ? -rows : rows)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "raven", write, onAction })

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
