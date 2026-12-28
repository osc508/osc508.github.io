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
    Custom,
}
```

Something that can be done to an element (§9.1).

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
- `SetValue`: Comes with a value or a number.
- `SetSelection`: Comes with the caret or selection to move to.
- `Custom`: Comes with the id of one of the element's `custom_actions`. An element doesn't list this among its other actions. `custom_actions`: Element::custom_actions
