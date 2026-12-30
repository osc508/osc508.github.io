import { Client, type Action, type Element, type Role, type Tree } from "osc508"

type Paragraph = { before: string; link: string; after: string; opens: string }

const pages: Record<string, Paragraph[]> = {
  "Syncing Notes": [
    {
      before: "Notes sync every hour, and you can ",
      link: "work offline",
      after: " in between.",
      opens: "Working Offline",
    },
    {
      before: "If two devices changed a note, ",
      link: "choose a version",
      after: " to keep.",
      opens: "Choosing A Version",
    },
  ],
  "Working Offline": [
    {
      before: "Once you're online, ",
      link: "sync your notes",
      after: " to send your changes.",
      opens: "Syncing Notes",
    },
  ],
  "Choosing A Version": [
    {
      before: "Both versions stay until you ",
      link: "sync your notes",
      after: " again.",
      opens: "Syncing Notes",
    },
  ],
}

let page = "Syncing Notes"
let focus = 0 // 0 is the heading, 1 is the first link

// An element for text on the screen.
function part(role: Role, text: string, col: number, row: number): Element {
  return { key: text, role, label: text, bounds: { col, row, cols: text.length, rows: 1 } }
}

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const paragraphs = pages[page].map(({ before, link, after }, i): Element => {
    const row = i + 2
    return {
      key: `row ${row}`,
      role: "paragraph",
      children: [
        part("text", before, 0, row),
        { ...part("link", link, before.length, row), actions: ["click"] },
        part("text", after, before.length + link.length, row),
      ],
    }
  })
  const heading: Element = { ...part("heading", page, 0, 0), level: 1 }
  return {
    root: { key: "help", role: "region", label: "Help", children: [heading, ...paragraphs] },
    focus: focus ? pages[page][focus - 1].link : page,
  }
}

function draw() {
  write(`\x1b[H\x1b[J\x1b[1m${page}\x1b[0m\r\n\r\n`)
  pages[page].forEach(({ before, link, after }, i) => {
    const style = i + 1 === focus ? "\x1b[7m" : "\x1b[4m"
    write(`${before}${style}${link}\x1b[0m${after}\r\n`)
  })
  if (client.wanted) client.publish(describe())
}

// Opens the page that a link is for, and moves to its heading.
function follow(name: string) {
  const paragraph = pages[page].find(({ link }) => link === name)
  if (!paragraph) return
  page = paragraph.opens
  focus = 0
}

function onKey(key: string) {
  const links = pages[page]
  if (key === "\r" && focus) {
    follow(links[focus - 1].link)
  } else if (key === "\t") {
    focus = (focus % links.length) + 1
  } else if (key === "\x1b[Z") {
    focus = focus > 1 ? focus - 1 : links.length // Shift+Tab
  }
}

function onAction(action: Action) {
  follow(action.key)
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "help", write, onAction })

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
