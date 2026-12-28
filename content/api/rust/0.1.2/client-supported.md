# `Client::supported`

```rust
pub fn supported(&self) -> Option<bool>
```

Whether the terminal supports the protocol, or `None` if it hasn't
answered yet. Some terminals that don't support it never answer.
