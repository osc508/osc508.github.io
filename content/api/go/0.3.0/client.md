# `Client`

```go
type Client struct {
	// contains filtered or unexported fields
}
```

Your program's connection to the terminal for OSC 508. It asks whether the terminal supports the protocol, sends it trees, and passes on what the terminal says back.

Make one when your program starts, and use the same one until it exits.

## Example

```go
client := osc508.New(tty, osc508.Options{
	Name:     "myapp",
	OnDemand: app.Redraw,
	OnAction: app.Act,
})
client.Start()
defer client.Close()

app.OnInput(func(input []byte) {
	if !client.Feed(input) {
		app.HandleKeys(input)
	}
})
app.AfterDraw(func() {
	if client.Wanted() {
		if err := client.Publish(app.Tree()); err != nil {
			logError(err)
		}
	}
})
app.Run()
```

## Using a client

1. Make it with [`New`](new.md), and call [`Client.Start`](client-start.md) once the terminal is in raw mode.
2. Pass everything your program reads from the terminal to [`Client.Feed`](client-feed.md).
3. After each frame, call [`Client.Publish`](client-publish.md) if [`Client.Wanted`](client-wanted.md) is true.
4. Call [`Client.Suspend`](client-suspend.md) before another program uses the terminal, and [`Client.Resume`](client-resume.md) afterwards.
5. Call [`Client.Close`](client-close.md) before your program exits.

If the terminal doesn't support OSC 508, all of these are safe to call and nothing is sent, so your program doesn't need a separate path for that.

## Threads

You can call its methods from any goroutine. [`Client.Suspend`](client-suspend.md) and [`Client.Close`](client-close.md) are the only ones that wait for the terminal to answer.
