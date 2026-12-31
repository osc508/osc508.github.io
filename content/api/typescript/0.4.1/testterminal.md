# `TestTerminal`

```typescript
class TestTerminal
```

A pretend terminal with a screen reader attached, for testing your program from its output and input alone. It's in `osc508/testing`, so your program doesn't load it.

Give it everything that your program writes, and give your program everything that it sends. It answers your program's questions, keeps the tree that your program has sent, and can act on the elements in it as a screen reader would.

## Example

```ts
import { TestTerminal } from "osc508/testing"

const terminal = new TestTerminal({ send: (data) => stdin.write(data) })
stdout.on("data", (data) => terminal.write(data))
startApp({ stdin, stdout })
await settled() // however your tests wait for the program

expect(terminal.focused?.label).toBe("main.ts")
terminal.act(terminal.find("option", "README.md"), "click")
await settled()
expect(terminal.find("status").value).toBe("Opened README.md")
```

## Things to know

- It answers after your program's own code has run, as a real terminal would, so wait for your program before you look at the tree.
- It only does what an element offers. Anything else is an error, because a real terminal wouldn't offer it.
- [`TestTerminal.format`](testterminal-format.md) gives the whole tree as text, for snapshots. To test only the tree that your program builds, without a terminal, use [`format`](format.md).

## Fields

### `announcements`

```typescript
readonly announcements: TestAnnouncement[] = []
```

What has been announced without being on the screen, oldest first.
