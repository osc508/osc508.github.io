# `Client.Clear`

```go
func (c *Client) Clear() error
```

Clear says that there's no tree right now, such as on a screen the program
can't describe yet (§4). Consumers go back to the terminal's text, and the
session goes on, so publish a tree again when there is one. It does nothing if
the terminal has no tree, or if no one wants trees.
