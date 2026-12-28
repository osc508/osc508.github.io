# `Client.Feed`

```go
func (c *Client) Feed(input []byte) bool
```

Feed takes the program's input, which can be split anywhere, and looks for the
terminal's messages in it. It can be called before Start. It reports whether
the input was nothing but whole messages of the protocol's, so that a program
that passes one sequence at a time can drop those. Others are safe to skip.
