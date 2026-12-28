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

A number from 1 to 65535 that tells the action apart from the element's others. Your program gets it back when someone chooses the action. An action with any other number isn't sent.

### `label`

```rust
pub label: String
```

What the action does, in the words that people choose it by, such as "Stage file".
