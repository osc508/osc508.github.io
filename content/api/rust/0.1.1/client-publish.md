# `Client::publish`

```rust
pub fn publish(&self, tree: &Tree) -> Result<(), Error>
```

Sends what has changed since the last tree. It does nothing if nothing
has, or if no one wants trees.

## Errors

When the tree breaks one of the protocol's limits, or the terminal can't
be written to. The terminal still has the last tree that could be sent.
