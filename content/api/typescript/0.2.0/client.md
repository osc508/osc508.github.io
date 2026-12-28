# `Client`

```typescript
class Client
```

Your program's connection to the terminal for OSC 508. It asks whether the terminal supports the protocol, sends it trees, and passes on what the terminal says back.

Make one when your program starts, and use the same one until it exits.

## Example

```typescript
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
```

## Using a client

1. Make it with [`new Client`](client-new.md), and call [`Client.start`](client-start.md) once the terminal is in raw mode.
2. Pass everything your program reads from the terminal to [`Client.feed`](client-feed.md).
3. After each frame, call [`Client.publish`](client-publish.md) if [`Client.wanted`](client-wanted.md) is true.
4. Call [`Client.suspend`](client-suspend.md) before another program uses the terminal, and [`Client.resume`](client-resume.md) afterwards.
5. Call [`Client.close`](client-close.md) before your program exits.

If the terminal doesn't support OSC 508, all of these are safe to call and nothing is sent, so your program doesn't need a separate path for that.

## Threads

Its callbacks run while [`Client.feed`](client-feed.md) is running, so they have finished by the time it returns.
