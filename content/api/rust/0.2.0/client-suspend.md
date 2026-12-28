# `Client::suspend`

```rust
pub fn suspend(&self)
```

Ends the session for a while, so that another program can use the terminal. Call it before you open an editor or a pager, and before your program stops itself, as with Ctrl+Z.

The terminal stops showing your program's tree. Without this, a screen reader could go on describing your program while the editor is open, and the terminal's messages could end up in the editor as if someone had typed them.


## Returns

Nothing. By the time it returns, the terminal has sent its last messages, or a second has passed.

## Example

```rust
client.suspend();
let status = std::process::Command::new(editor).arg(path).status();
client.resume();
```

## Waiting for the terminal

The terminal may have sent messages that your program hasn't read yet. They have to be read before the other program starts, so this waits for them. It's usually instant.

It reads the terminal itself while it waits, and drops what it reads, so make sure that nothing else is reading the terminal's input at the time.

## Things to know

- Call it while the terminal is still in raw mode. Otherwise the terminal's last messages can show up on the screen.
- Call [`Client::resume`](client-resume.md) when your program has the terminal back. The terminal then asks for a tree if anything still wants one.
- Until then, [`Client::wanted`](client-wanted.md) is false and [`Client::publish`](client-publish.md) does nothing.
- Before your program exits, let the client be dropped, which does the same cleanup. `std::process::exit` doesn't drop anything, so call this first.

## See also

[`Client::resume`](client-resume.md), [`Client::feed`](client-feed.md)
