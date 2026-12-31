# `Selection.caret`

```python
def caret(cls, index: int) -> Selection
```

Describes a caret in an element's text, with nothing selected.

A [`Selection`](selection.md) has two ends, and a caret has both of them in the same place. With this, you give the place once.

## Parameters

- `index`: Where the caret is, as an index into the element's value.

## Example

```python
field = Element("textbox", key="search", label="Search", value=text, selection=Selection.caret(cursor))
```

## See also

[`Selection`](selection.md), [`Element`](element.md)
