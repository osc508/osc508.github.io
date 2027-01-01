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

Where the selection starts, which is the end that stays put while people change it. It can come after `focus`.

It's counted in Unicode code points from 0, not in bytes. [`Selection::from_bytes`](selection-from_bytes.md) converts from indexes in a string.

### `focus`

```rust
pub focus: usize
```

Where the caret is, counted in the same way. It's the same as `anchor` when nothing is selected.
