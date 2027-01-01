# `Selection`

```python
class Selection(NamedTuple):
    anchor: int
    focus: int
```

A caret, when both ends are equal, or a selection, as indexes into an element's `value`.

## Fields

### `anchor`

```python
anchor: int
```

Where the selection starts, which is the end that stays put while people change it. It can come after `focus`.

It's counted in characters from 0, as Python's own string indexes are.

### `focus`

```python
focus: int
```

Where the caret is, counted in the same way. It's the same as `anchor` when nothing is selected.
