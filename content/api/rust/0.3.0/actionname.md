# `ActionName`

```rust
pub enum ActionName {
    Click,
    Focus,
    Expand,
    Collapse,
    Increment,
    Decrement,
    ScrollIntoView,
    ScrollUp,
    ScrollDown,
    ShowContextMenu,
    Dismiss,
    SetValue,
    SetSelection,
}
```

Something that can be done to an element (§9.1). The program's own actions
are `custom_actions` instead.

## Values

- `Click`
- `Focus`
- `Expand`
- `Collapse`
- `Increment`
- `Decrement`
- `ScrollIntoView`
- `ScrollUp`
- `ScrollDown`
- `ShowContextMenu`
- `Dismiss`
- `SetValue`: Arrives as `ActionKind::SetValue` or `ActionKind::SetNumber`.
- `SetSelection`
