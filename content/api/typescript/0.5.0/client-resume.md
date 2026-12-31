# `Client.resume`

```typescript
resume(): void
```

Starts the session again after [`Client.suspend`](client-suspend.md). Call it once your program has the terminal back and has put it in raw mode.

The terminal has forgotten your program's tree by then. If something still wants one, it asks again through [`Client.feed`](client-feed.md), and the next [`Client.publish`](client-publish.md) sends the whole tree.

## Example

```typescript
await client.suspend()
openEditor()
process.stdin.setRawMode(true)
client.resume()
draw()
```

## Things to know

- If the client isn't suspended, it does nothing.
- A client that's been closed can't be resumed. Make a new one.

## See also

[`Client.suspend`](client-suspend.md), [`Client.feed`](client-feed.md), [`Client.publish`](client-publish.md)
