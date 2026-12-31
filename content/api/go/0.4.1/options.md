# `Options`

```go
type Options struct {
	Name string

	OnDemand func()

	OnAction func(Action)

	TextActions bool

	SkipQuery bool

	SkipDrain bool
}
```

What a client needs to know about your program, and what to call when the terminal wants something. Only the name is needed. Pass it to [`New`](new.md).

## Fields

### `Name`

```go
Name string
```

Name is the program's display name.

### `OnDemand`

```go
OnDemand func()
```

OnDemand is called when the terminal starts wanting trees, or needs a
whole one again. Draw a frame and publish its tree. It's called on the
goroutine that calls [`Client.Feed`](client-feed.md).

### `OnAction`

```go
OnAction func(Action)
```

OnAction is called when a consumer acts on an element, on the goroutine
that calls [`Client.Feed`](client-feed.md). Pass the action to the program's own event
loop. If it's nil, the terminal isn't told that actions are welcome.

### `TextActions`

```go
TextActions bool
```

TextActions says that OSC sequences in the program's input reach
[`Client.Feed`](client-feed.md), and that its own input parser doesn't take them for typing.
If not, text actions aren't asked for (§9.3).

### `SkipQuery`

```go
SkipQuery bool
```

SkipQuery says that the program has asked whether the terminal supports
the protocol itself, and been told that it does. Start then begins the
session without asking again.

### `SkipDrain`

```go
SkipDrain bool
```

SkipDrain leaves draining to the program, for one that reads and drops
the terminal's last messages itself when a session ends (§6.6).
