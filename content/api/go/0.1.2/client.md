# `Client`

```go
type Client struct {
	// contains filtered or unexported fields
}
```

Client is a program's side of a session. Its methods can be called from any
goroutine, and only Suspend and Close wait for the terminal.
