# `unionBounds`

```typescript
function unionBounds(a: Bounds | undefined, b: Bounds | undefined): Bounds | undefined
```

Joins two rectangles into the smallest one that has both inside it, such as for a label and the field next to it.

One without cells doesn't count, so you can start with an empty one and add to it.
The same goes for `undefined`. Without any other, the result is `undefined`.

## See also

[`clipBounds`](clipbounds.md), [`Bounds`](bounds.md)
