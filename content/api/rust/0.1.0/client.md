# `Client`

```rust
pub struct Client;
```

A program's side of a session. The session ends when this is dropped, which
waits for the terminal like [`Client::suspend`](client-suspend.md).
