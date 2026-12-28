# `Client::suspend`

```rust
pub fn suspend(&self)
```

Ends the session before the program hands the terminal to another, such
as an editor, or stops itself (§6.4). Call it while nothing else reads
the terminal: it reads and drops the terminal's last messages for the
session, for up to a second (§6.6).
