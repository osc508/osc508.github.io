import { spawnSync } from "node:child_process"
import type { Client } from "osc508"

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
