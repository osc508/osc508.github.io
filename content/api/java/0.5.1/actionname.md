# `ActionName`

```java
public enum ActionName {
    CLICK,
    FOCUS,
    EXPAND,
    COLLAPSE,
    INCREMENT,
    DECREMENT,
    SCROLL_INTO_VIEW,
    SCROLL_UP,
    SCROLL_DOWN,
    SHOW_CONTEXT_MENU,
    DISMISS,
    CUSTOM,
    SET_VALUE,
    SET_SELECTION,
}
```

Something that can be done to an element (§9.1).

## Values

- `CLICK`: Do what the element is for, such as pressing a button.
- `FOCUS`: Move the user's attention to the element.
- `EXPAND`: Open the element.
- `COLLAPSE`: Close the element.
- `INCREMENT`: Raise the element's number by a step.
- `DECREMENT`: Lower the element's number by a step.
- `SCROLL_INTO_VIEW`: Scroll until the element is on screen.
- `SCROLL_UP`: Scroll the element's content up.
- `SCROLL_DOWN`: Scroll the element's content down.
- `SHOW_CONTEXT_MENU`: Open the element's context menu.
- `DISMISS`: Close the element, such as a dialog.
- `CUSTOM`: One of the element's custom actions. List it there, not in `Element.actions`.
- `SET_VALUE`: Change the element's text or number.
- `SET_SELECTION`: Move the caret or the selection in the element's text.
