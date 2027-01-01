# `Checked`

```rust
pub enum Checked {
    False,
    True,
    Mixed,
}
```

Whether something is checked.

## Values

- `False`: Off.
- `True`: On.
- `Mixed`: Partly on. This is only for a `checkbox` or `menuitemcheckbox` that stands for several others, when only some of them are checked (§7.3). Terminals take it for false on a `radio`, `menuitemradio` or `switch`.
