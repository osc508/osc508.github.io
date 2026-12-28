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

_Not described yet._

### `row`

```rust
pub row: u16
```

_Not described yet._

### `cols`

```rust
pub cols: u16
```

_Not described yet._

### `rows`

```rust
pub rows: u16
```

_Not described yet._
