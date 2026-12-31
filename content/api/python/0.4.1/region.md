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

How many rows of the screen your program draws in.

### `cursor`

```python
cursor: Optional[int] = None
```

Which of those rows the cursor is on once a frame is drawn, counted from 0. Leave it out if that's the last one, which is where most inline programs leave it.
