# `Client.Resume`

```go
func (c *Client) Resume()
```

Starts the session again after [`Client.Suspend`](client-suspend.md). Call it once your program has the terminal back and has put it in raw mode.

The terminal has forgotten your program's tree by then. If something still wants one, it asks again through [`Client.Feed`](client-feed.md), and the next [`Client.Publish`](client-publish.md) sends the whole tree.

## Example

```go
client.Suspend()
openEditor()
enableRawMode()
client.Resume()
draw()
```

## Things to know

- If the client isn't suspended, it does nothing.
- A client that's been closed can't be resumed. Make a new one.

## See also

[`Client.Suspend`](client-suspend.md), [`Client.Feed`](client-feed.md), [`Client.Publish`](client-publish.md)
