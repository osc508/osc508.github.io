# `new Client`

```typescript
new Client(options: Options)
```

Makes a client. It doesn't write anything to the terminal until you call [`Client.start`](client-start.md).

## Parameters

- `options`: Your program's name, how to write to the terminal, and what to call when the terminal wants something. Only `name` and `write` are needed. See [`Options`](options.md).



## Example

```typescript
const client = new Client({
  name: "myapp",
  write: (data) => process.stdout.write(data),
  onDemand: () => app.redraw(),
  onAction: (action) => app.act(action),
})
client.start()
```

## Things to know

- Callbacks run while [`Client.feed`](client-feed.md) is running. If your program has an event loop, have them add to it instead of drawing right away.
- Without a callback for actions, screen reader users can read your program's interface but can't act on it through the tree.

## See also

[`Client.start`](client-start.md), [`Client.feed`](client-feed.md), [`Client.publish`](client-publish.md), [`Options`](options.md)
