# `Action`

```rust
pub struct Action {
    pub key: String,
    pub kind: ActionKind,
}
```

Something a screen reader or an agent asked the program to do.

## Fields

### `key`

```rust
pub key: String
```

The key of the element to act on. It's always one that was in the last tree you published.

### `kind`

```rust
pub kind: ActionKind
```

What to do to it, with what it takes to do it, such as the new text. It's always something that the element listed. See [`ActionKind`](actionkind.md).
