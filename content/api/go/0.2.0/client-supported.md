# `Client.Supported`

```go
func (c *Client) Supported() (supported, answered bool)
```

Says whether the terminal supports OSC 508.

You rarely need it. To decide whether to build a tree, check [`Client.Wanted`](client-wanted.md) instead, which is only true when the terminal supports the protocol and something is reading trees.

## Returns

- `supported`: whether the terminal supports it. `false` until it answers.
- `answered`: whether it has answered yet.

## See also

[`Client.Wanted`](client-wanted.md), [`Client.Start`](client-start.md), [`Client.Feed`](client-feed.md)
