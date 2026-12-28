# `Selection`

```rust
pub struct Selection {
    pub anchor: usize,
    pub focus: usize,
}
```

A caret, when both ends are the same, or a selection, counted in code
points into an element's value (§7.8).

## Fields

### `anchor`

```rust
pub anchor: usize
```

Where the selection starts.

### `focus`

```rust
pub focus: usize
```

Where it ends, which is where the caret is.
