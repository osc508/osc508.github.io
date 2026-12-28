# `Client.Start`

```go
func (c *Client) Start()
```

Asks the terminal whether it supports OSC 508. It doesn't wait for the answer, which arrives through [`Client.Feed`](client-feed.md).

If the answer is yes, the session starts by itself, and [`Client.Wanted`](client-wanted.md) becomes true once something wants to read your program's tree. If it's no, the client stays quiet.

Call it once the terminal is in raw mode. Otherwise the answer can show up on the screen as if someone had typed it.

## Example

```go
enableRawMode()
client.Start()
```

## Things to know

- Only the first call does anything.
- If `SkipQuery` is set in the [`Options`](options.md), it starts the session without asking.

## See also

[`New`](new.md), [`Client.Feed`](client-feed.md), [`Client.Supported`](client-supported.md), [`Client.Close`](client-close.md)
