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

How many rows.

### `cursor`

```rust
pub cursor: Option<u16>
```

Which of them the cursor is on once a frame is drawn, from 0. `None`
means the last one, where most inline programs leave it.
