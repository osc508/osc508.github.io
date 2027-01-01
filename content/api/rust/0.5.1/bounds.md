# `Bounds`

```rust
pub struct Bounds {
    pub col: u16,
    pub row: u16,
    pub cols: u16,
    pub rows: u16,
}
```

A rectangle of cells, relative to the program's region: the whole screen for
a fullscreen program (§7.5). Terminals use it to show what a screen reader is
reading, so give it to the focused element and to those that take actions.

## Fields

### `col`

```rust
pub col: u16
```

The column of its left edge, counted from 0.

### `row`

```rust
pub row: u16
```

The row of its top edge, counted from 0.

### `cols`

```rust
pub cols: u16
```

How many columns wide it is.

### `rows`

```rust
pub rows: u16
```

How many rows tall it is.
