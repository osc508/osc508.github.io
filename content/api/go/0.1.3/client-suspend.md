# `Client.Suspend`

```go
func (c *Client) Suspend()
```

Suspend ends the session before the program hands the terminal to another,
such as an editor, or stops itself (§6.4). It returns once the terminal has
sent its last messages for the session, or after a second, so keep passing
input to Feed until it does (§6.6).
