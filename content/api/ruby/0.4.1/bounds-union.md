# `Bounds#union`

```ruby
def union: (Bounds other) -> Bounds
```

Joins two rectangles into the smallest one that has both inside it, such as for a label and the field next to it.

One without cells doesn't count, so you can start with an empty one and add to it.

## See also

[`Bounds#clip`](bounds-clip.md), [`Bounds`](bounds.md)
