# `Selection::from_bytes`

```rust
pub fn from_bytes(value: &str, anchor: usize, focus: usize) -> Self
```

Converts indexes into `value`, the element's text, as `str` counts them.
They're the same for a caret.
