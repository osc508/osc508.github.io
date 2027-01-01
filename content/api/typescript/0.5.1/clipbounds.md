# `clipBounds`

```typescript
function clipBounds(bounds: Bounds | undefined, to: Bounds | undefined): Bounds | undefined
```

Cuts an element's bounds to a rectangle, such as the screen or the pane that it's in.

Use it for anything that can be partly out of view, such as a long line in a pane that scrolls sideways. Terminals draw a screen reader's outline around the bounds, so the outline would cover other parts of the screen without this.

## Returns

The part that's inside, or `undefined` if no cell of it is or if either is `undefined`.

## See also

[`unionBounds`](unionbounds.md), [`Bounds`](bounds.md)
