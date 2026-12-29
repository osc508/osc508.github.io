# `ActionName`

```csharp
public enum ActionName
{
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
    Custom,
    SetValue,
    SetSelection,
}
```

Something that can be done to an element (§9.1).

Terminals send the first twelve as these numbers.

## Values

- `Click`: Do what the element is for, such as pressing a button.
- `Focus`: Move the user's attention to the element.
- `Expand`: Open the element.
- `Collapse`: Close the element.
- `Increment`: Raise the element's number by a step.
- `Decrement`: Lower the element's number by a step.
- `ScrollIntoView`: Scroll until the element is on screen.
- `ScrollUp`: Scroll the element's content up.
- `ScrollDown`: Scroll the element's content down.
- `ShowContextMenu`: Open the element's context menu.
- `Dismiss`: Close the element, such as a dialog.
- `Custom`: One of the element's `Element.CustomActions`. List it there, not in `Element.Actions`.
- `SetValue`: Change the element's text or number.
- `SetSelection`: Move the caret or the selection in the element's text.
