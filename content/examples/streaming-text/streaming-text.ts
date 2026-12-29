import { Client, type Element, type Tree } from "osc508"

const reply = `\
The test fails because the session expires too soon. It
lasts for 30 minutes, and the test moves the clock ahead
by an hour. I made the session last for two hours.`
const gap = 100 // milliseconds between two pieces of the reply

let text = "" // what the user is typing
let question = "" // what they sent
let length = 0 // how much of the reply has arrived
let status = ""

// Describes the screen to screen readers. Runs after every frame.
function describe(): Tree {
  const conversation: Element[] = []
  if (question) {
    conversation.push({
      key: "question",
      role: "text",
      label: question,
      bounds: { col: 2, row: 0, cols: question.length, rows: 1 },
    })
  }
  if (length > 0) {
    conversation.push({
      key: "reply",
      role: "text",
      label: reply.slice(0, length).replaceAll("\n", " "),
      bounds: { col: 0, row: 2, cols: 56, rows: 3 },
    })
  }
  return {
    root: {
      key: "root",
      role: "group",
      label: "Assistant",
      children: [
        // It isn't live, because the reply changes all the time.
        { key: "log", role: "log", label: "Conversation", children: conversation },
        { key: "status", role: "status", value: status },
        {
          key: "message",
          role: "textbox",
          label: "Message",
          value: text,
          selection: { anchor: text.length, focus: text.length },
          bounds: { col: 2, row: 8, cols: 54, rows: 1 },
        },
      ],
    },
    focus: "message",
  }
}

function draw() {
  write("\x1b[H\x1b[J")
  if (question) write(`> ${question}`)
  const arrived = reply.slice(0, length).replaceAll("\n", "\r\n")
  write(`\x1b[3H${arrived}\x1b[7H${status}\x1b[9H> ${text}`)
  if (client.wanted) client.publish(describe())
}

function press(key: string) {
  if (key === "\r") send() // Enter
  else if (key === "\x7f") text = text.slice(0, -1) // Backspace
  else if (key >= " " && key <= "~" && text.length < 50) text += key
}

function send() {
  if (text === "" || status === "Working") return
  question = text
  text = ""
  length = 0
  status = "Working"
  setTimeout(tick, gap)
}

// Runs when a piece of the reply arrives.
function tick() {
  if (closing) return
  length = Math.min(length + 6, reply.length)
  if (length === reply.length) status = "Reply finished"
  else setTimeout(tick, gap)
  draw()
}

function write(data: string) {
  process.stdout.write(data)
}

const client = new Client({ name: "assistant", write })

process.stdin.setRawMode(true)
process.stdin.setEncoding("utf8")
write("\x1b[?1049h") // the alternate screen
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
      write("\x1b[?1049l")
      process.exit()
    }
    // Not an arrow key.
    if (!data.startsWith("\x1b")) for (const key of data) press(key)
  }
  draw()
})
