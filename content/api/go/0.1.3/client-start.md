# `Client.Start`

```go
func (c *Client) Start()
```

Start asks the terminal whether it supports the protocol, unless SkipQuery is
set. The answer comes in through Feed, and starts the session.
