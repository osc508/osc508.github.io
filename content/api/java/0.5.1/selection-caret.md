# `Selection.caret`

```java
public static Selection caret(String value, int index)
```

Describes a caret in an element's text, with nothing selected.

A [`Selection`](selection.md) has two ends, and a caret has both of them in the same place. It's also counted in Unicode code points, which isn't how strings count here. With this, you give the place once, as an index into the string.

## Parameters

- `value`: The element's value.
- `index`: Where the caret is in it, as an index into the string.

## Example

```java
Element field = new Element(Role.TEXTBOX, "search")
        .label("Search")
        .value(text)
        .selection(Selection.caret(text, cursor));
```

## See also

[`Selection`](selection.md), [`Selection.fromIndexes`](selection-fromindexes.md), [`Element`](element.md)
