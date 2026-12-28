# `Client::start`

```rust
pub fn start(name: &str) -> Self
```

Asks the terminal whether it supports the protocol, without waiting for
the answer. That comes in through [`Client::feed`](client-feed.md), and starts the
session. Call this once the terminal is in raw mode, or else the answer
shows up on the screen.

Without a terminal, and always on systems other than Unix, the client
does nothing.
