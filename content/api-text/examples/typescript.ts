import { spawnSync } from "node:child_process"
import { caret, Client, connectList, splitText, type Action, type Element, type Tree } from "osc508"
import { drainSync } from "osc508/exit"

export function publish(client: Client, draw: () => void, log: (error: Error) => void) {
  // #publish
  draw()

  if (client.wanted) {
    const error = client.publish({
      root: {
        key: "files",
        role: "listbox",
        label: "Files",
        children: [{ key: "file:main.ts", role: "option", label: "main.ts, modified", selected: true }],
      },
      focus: "file:main.ts",
    })
    if (error) log(error)
  }
  // #end
}

export async function suspend(client: Client, editor: string, path: string) {
  // #suspend
  await client.suspend()
  spawnSync(editor, [path], { stdio: "inherit" })
  client.resume()
  // #end
}

interface App {
  redraw(): void
  act(action: Action): void
  onInput(handle: (input: string) => void): void
  handleKeys(input: string): void
  afterDraw(handle: () => void): void
  tree(): Tree
  run(): Promise<void>
}

export async function whole(app: App, log: (error: Error) => void) {
  // #type.client
  const client = new Client({
    name: "myapp",
    write: (data) => process.stdout.write(data),
    onDemand: () => app.redraw(),
    onAction: (action) => app.act(action),
  })
  client.start()

  app.onInput((input) => {
    if (!client.feed(input)) app.handleKeys(input)
  })
  app.afterDraw(() => {
    if (client.wanted) {
      const error = client.publish(app.tree())
      if (error) log(error)
    }
  })

  await app.run()
  await client.close()
  // #end
}

export function create(app: App) {
  // #new
  const client = new Client({
    name: "myapp",
    write: (data) => process.stdout.write(data),
    onDemand: () => app.redraw(),
    onAction: (action) => app.act(action),
  })
  client.start()
  // #end
  return client
}

export function start(client: Client) {
  // #start
  process.stdin.setRawMode(true)
  client.start()
  // #end
}

export function feed(client: Client, handleKeys: (input: string) => void) {
  // #feed
  process.stdin.setEncoding("utf8")
  process.stdin.on("data", (input: string) => {
    if (!client.feed(input)) handleKeys(input)
  })
  // #end
}

export function wanted(client: Client, tree: () => Tree, log: (error: Error) => void) {
  // #wanted
  if (client.wanted) {
    const error = client.publish(tree())
    if (error) log(error)
  }
  // #end
}

export function clear(client: Client, drawChart: () => void) {
  // #clear
  drawChart()
  client.clear()
  // #end
}

export function announce(client: Client, copySelection: () => void) {
  // #announce
  copySelection()
  client.announce("Copied to clipboard")
  // #end
}

export async function resume(client: Client, openEditor: () => void, draw: () => void) {
  // #resume
  await client.suspend()
  openEditor()
  process.stdin.setRawMode(true)
  client.resume()
  draw()
  // #end
}

export async function close(client: Client) {
  // #close
  await client.close()
  process.stdin.setRawMode(false)
  // #end
}

export function element(): Element {
  // #type.element
  const file: Element = {
    key: "file:main.ts",
    role: "option",
    label: "main.ts, modified",
    selected: true,
    pos: 212,
    size: 5000,
    actions: ["focus", "click"],
    bounds: { col: 0, row: 4, cols: 80, rows: 1 },
  }
  // #end
  return file
}

export function connect(field: Element, list: Element, selected: string, pressedArrow: boolean): Tree {
  // #connect-list
  const focus = connectList(field, list, { current: selected, atItem: pressedArrow })
  const tree: Tree = { root: { role: "group", children: [field, list] }, focus }
  // #end
  return tree
}

export function split(client: Client, answer: string) {
  // #split-text
  for (const part of splitText(answer)) client.announce(part)
  // #end
}

export function moveCaret(text: string, cursor: number): Element {
  // #caret
  const field: Element = { key: "search", role: "textbox", label: "Search", value: text, selection: caret(text, cursor) }
  // #end
  return field
}

export function handle(write: (data: string) => void, openFile: (path: string) => void) {
  // #handle
  const client = new Client({ name: "myapp", write, onAction: (action) => void client.handle(action) })

  const file: Element = {
    key: "file:main.ts",
    role: "option",
    label: "main.ts",
    actions: ["click"],
    onAction: () => openFile("main.ts"),
  }
  // #end
  return file
}

export function exit(client: Client) {
  // #drain-sync
  process.on("exit", () => {
    void client.close()
    drainSync(client)
  })
  // #end
}

export async function drained(client: Client, readInput: () => string) {
  // #drained
  void client.close()
  const deadline = Date.now() + 1000
  while (!client.drained && Date.now() < deadline) client.feed(readInput())
  // #end
}
