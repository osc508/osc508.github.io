# `Action`

```rust
pub struct Action {
    pub key: String,
    pub name: ActionName,
    pub custom_id: Option<u16>,
    pub value: Option<String>,
    pub num: Option<f64>,
    pub selection: Option<Selection>,
}
```

Something a screen reader or an agent asked the program to do.

## Fields

### `key`

```rust
pub key: String
```

The key of the element to act on.

### `name`

```rust
pub name: ActionName
```

What to do to it. Only what the element listed arrives here.

### `custom_id`

```rust
pub custom_id: Option<u16>
```

The id of the custom action, for `ActionName::Custom`.

### `value`

```rust
pub value: Option<String>
```

The new value, for `ActionName::SetValue` on an element with text. It
has no control characters, except for line breaks and tabs if the element
is multiline.

### `num`

```rust
pub num: Option<f64>
```

The new value, for `ActionName::SetValue` on an element with a number.

### `selection`

```rust
pub selection: Option<Selection>
```

The new caret or selection, for `ActionName::SetSelection`.
