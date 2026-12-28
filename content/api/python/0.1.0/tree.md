# `Tree`

```python
@dataclass
class Tree:
    root: Element
    focus: Optional[str] = None
    presentation: Presentation = "replace"
    region: Optional[Region] = None
```

A program's whole interface, as it is on screen now.

## Fields

### `root`

```python
root: Element
```

_Not described yet._

### `focus`

```python
focus: Optional[str] = None
```

The key of the element the user's attention is on. Left out, or missing from the tree, means
the root.

### `presentation`

```python
presentation: Presentation = "replace"
```

_Not described yet._

### `region`

```python
region: Optional[Region] = None
```

Left out for fullscreen programs.
