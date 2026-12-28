# `Region`

```python
class Region(NamedTuple):
    rows: int
    cursor: Optional[int] = None
```

The part of the screen an inline program draws in (§7.5).

## Fields

### `rows`

```python
rows: int
```

_Not described yet._

### `cursor`

```python
cursor: Optional[int] = None
```

The region's row the cursor is on after a frame, from 0. The last one if it's left out.
