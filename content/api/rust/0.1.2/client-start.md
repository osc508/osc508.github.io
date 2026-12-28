# `Client::start`

```rust
pub fn start(name: &str) -> Self
```

Asks the terminal whether it supports the protocol, without waiting for
the answer. That comes in through [`Client::feed`](client-feed.md), and starts the
session. Call this once the terminal is in raw mode, or else the answer
shows up on the screen.

The terminal is told that the program takes text actions, which arrive as
OSC sequences (§9.3), so the program's input parser has to pass those to
[`Client::feed`](client-feed.md) and not read them as typing.

Without a terminal, and always on systems other than Unix and Windows, the
client does nothing.
