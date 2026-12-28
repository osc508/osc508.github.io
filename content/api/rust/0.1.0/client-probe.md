# `Client::probe`

```rust
pub fn probe(name: &str) -> (Self, Vec<u8>)
```

Like [`Client::start`](client-start.md), for a program that can't pass its input to
[`Client::feed`](client-feed.md). Such a program sends whole trees, whether or not
anything reads them, and is offered no actions (§6.3a).

This waits for the terminal's answer, so call it before anything else
reads the terminal's input. Whatever else was read is returned too. It
was typed before the program started, so it belongs to the program.

The terminal can still send messages of its own later, so the program's
framework has to ignore escape sequences that it doesn't know. crossterm
0.29 doesn't: it swallows key presses after one. Programs on it need the
[patched version](https://github.com/osc508/crossterm/tree/osc508), which
passes the messages on, and [`Client::start`](client-start.md).
