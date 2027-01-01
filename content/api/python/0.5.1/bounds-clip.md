# `Bounds.clip`

```python
def clip(self, to: Bounds) -> Optional[Bounds]
```

Cuts an element's bounds to a rectangle, such as the screen or the pane that it's in.

Use it for anything that can be partly out of view, such as a long line in a pane that scrolls sideways. Terminals draw a screen reader's outline around the bounds, so the outline would cover other parts of the screen without this.

## Returns

The part that's inside, or `None` if no cell of it is.

## See also

[`Bounds.union`](bounds-union.md), [`Bounds`](bounds.md)
