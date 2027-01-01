# `ActionKind`

```rust
pub enum ActionKind {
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
    SetValue(String),
    SetNumber(f64),
    SetSelection(Selection),
    Custom(u16),
}
```

What to do to an element, with what it takes to do it. An element lists the
[`ActionName`](actionname.md) of each one it accepts.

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
- `SetValue(String)`: Replace the element's text, for `ActionName::SetValue`. The new text has no control characters, except for line breaks and tabs if the element is multiline.
- `SetNumber(f64)`: Replace the element's number, for `ActionName::SetValue`.
- `SetSelection(Selection)`: Move the caret or selection.
- `Custom(u16)`: Do one of the element's `custom_actions`, by its id. `custom_actions`: crate::Element::custom_actions
