# `Client.Close`

```go
func (c *Client) Close()
```

Close ends the session. Like Suspend, it waits up to a second for the
terminal's last messages, so keep passing input to Feed until it returns
(§6.6).
