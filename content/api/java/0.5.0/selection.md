# `Selection`

```java
public final class Selection {
    public Selection(int anchor, int focus)
    public int anchor()
    public int focus()
}
```

A caret, when both ends are equal, or a selection in an element's value.

The protocol counts in code points. An index into a Java string counts UTF-16 units, which is
different after characters like emoji, so convert with [`Selection.fromIndexes`](selection-fromindexes.md) and [`Selection.anchorIndex`](selection-anchorindex.md) or [`Selection.focusIndex`](selection-focusindex.md).

## Properties

### `anchor`

```java
public int anchor()
```

Where the selection starts, which is the end that stays put while people change it. It can come after `focus`.

It's counted in Unicode code points from 0, which isn't how Java strings count. [`Selection.fromIndexes`](selection-fromindexes.md) converts from indexes in a string.

### `focus`

```java
public int focus()
```

Where the caret is, counted in the same way. It's the same as `anchor` when nothing is selected.
