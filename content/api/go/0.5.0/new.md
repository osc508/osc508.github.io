# `New`

```go
func New(out io.Writer, options Options) *Client
```

Makes a client. It doesn't write anything to the terminal until you call [`Client.Start`](client-start.md).

## Parameters

- `out`: Where to write to the terminal, such as `os.Stdout`. If other goroutines write to the terminal too, use a writer with a lock, so that nothing lands in the middle of one of the client's writes.
- `options`: Your program's name, and what to call when the terminal wants something. Only `Name` is needed. See [`Options`](options.md).



## Example

```go
client := osc508.New(os.Stdout, osc508.Options{
	Name:     "myapp",
	OnDemand: app.Redraw,
	OnAction: app.Act,
})
client.Start()
```

## Things to know

- Callbacks run while [`Client.Feed`](client-feed.md) is running. If your program has an event loop, have them add to it instead of drawing right away.
- Without a callback for actions, screen reader users can read your program's interface but can't act on it through the tree.

## See also

[`Client.Start`](client-start.md), [`Client.Feed`](client-feed.md), [`Client.Publish`](client-publish.md), [`Options`](options.md)
