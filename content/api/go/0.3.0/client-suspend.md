# `Client.Suspend`

```go
func (c *Client) Suspend()
```

Ends the session for a while, so that another program can use the terminal. Call it before you open an editor or a pager, and before your program stops itself, as with Ctrl+Z.

The terminal stops showing your program's tree. Without this, a screen reader could go on describing your program while the editor is open, and the terminal's messages could end up in the editor as if someone had typed them.


## Returns

Nothing. By the time it returns, the terminal has sent its last messages, or a second has passed.

## Example

```go
client.Suspend()
cmd := exec.Command(editor, path)
cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
err := cmd.Run()
client.Resume()
```

## Waiting for the terminal

The terminal may have sent messages that your program hasn't read yet. They have to be read before the other program starts, so this waits for them. It's usually instant.

The messages still arrive through [`Client.Feed`](client-feed.md), so keep passing input to it from another goroutine. If only the goroutine that's waiting calls it, this takes the whole second.

## Things to know

- Call it while the terminal is still in raw mode. Otherwise the terminal's last messages can show up on the screen.
- Call [`Client.Resume`](client-resume.md) when your program has the terminal back. The terminal then asks for a tree if anything still wants one.
- Until then, [`Client.Wanted`](client-wanted.md) is false and [`Client.Publish`](client-publish.md) does nothing.
- Before your program exits, call [`Client.Close`](client-close.md) instead.

## See also

[`Client.Resume`](client-resume.md), [`Client.Close`](client-close.md), [`Client.Feed`](client-feed.md)
