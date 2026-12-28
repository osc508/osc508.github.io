# `Region`

```rust
pub struct Region {
    pub rows: u16,
    pub cursor: Option<u16>,
}
```

The rows of the screen that an inline program draws in (§7.5).

## Fields

### `rows`

```rust
pub rows: u16
```

How many rows of the screen your program draws in.

### `cursor`

```rust
pub cursor: Option<u16>
```

Which of those rows the cursor is on once a frame is drawn, counted from 0. Leave it out if that's the last one, which is where most inline programs leave it.
