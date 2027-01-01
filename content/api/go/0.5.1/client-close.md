# `Client.Close`

```go
func (c *Client) Close()
```

Ends the session for good. Call it before your program exits, while the terminal is still in raw mode.

The terminal stops showing your program's tree. Without this, its last messages could end up in the shell as if someone had typed them.


## Returns

Nothing. By the time it returns, the terminal has sent its last messages, or a second has passed.

## Example

```go
client.Close()
disableRawMode()
```

## Things to know

- The terminal's last messages arrive through [`Client.Feed`](client-feed.md), so keep passing input to it from another goroutine until this returns. Otherwise it takes the whole second.
- If your program is only making way for another one, call [`Client.Suspend`](client-suspend.md) instead.

## See also

[`Client.Suspend`](client-suspend.md), [`Client.Feed`](client-feed.md), [`Client.Start`](client-start.md)
