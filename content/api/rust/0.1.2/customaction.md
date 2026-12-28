# `CustomAction`

```rust
pub struct CustomAction {
    pub id: u16,
    pub label: String,
}
```

An action of the program's own (§9.2).

## Fields

### `id`

```rust
pub id: u16
```

From 1 to 65535. An action with 0 isn't sent.

### `label`

```rust
pub label: String
```

What users are told it does.
