# `Bounds`

```python
class Bounds(NamedTuple):
    col: int
    row: int
    cols: int
    rows: int
```

A rectangle of cells, relative to the program's region: the whole screen for a fullscreen
program. Terminals use it to show what a screen reader is reading, so give it to the focused
element and to those that take actions.

## Fields

### `col`

```python
col: int
```

The column of its left edge, counted from 0.

### `row`

```python
row: int
```

The row of its top edge, counted from 0.

### `cols`

```python
cols: int
```

How many columns wide it is.

### `rows`

```python
rows: int
```

How many rows tall it is.
