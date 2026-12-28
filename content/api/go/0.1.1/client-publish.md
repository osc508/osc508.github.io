# `Client.Publish`

```go
func (c *Client) Publish(tree Tree) error
```

Publish sends what has changed since the last tree. It does nothing if
nothing has, or if no one wants trees. An error means the tree itself can't
be sent, or the terminal can't be written to, and the terminal still has the
last one that could.
