# `Client::wanted`

```rust
pub fn wanted(&self) -> bool
```

Whether anything is reading trees. It's cheap, so check it before
building one.
