# `Client.Wanted`

```go
func (c *Client) Wanted() bool
```

Wanted reports whether anything is reading trees. It's cheap, so check it
before building one.
