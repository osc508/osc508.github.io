# `Selection::to_bytes`

```rust
pub fn to_bytes(self, value: &str) -> (usize, usize)
```

The anchor and the focus as indexes into `value`, the element's text. They
can be used to slice it.
