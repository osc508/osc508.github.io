# `New`

```go
func New(out io.Writer, options Options) *Client
```

New makes a client that writes to the terminal through out. Each write is one
or more whole sequences, so out has to keep its writes whole among the
program's own. Nothing is written until Start.
