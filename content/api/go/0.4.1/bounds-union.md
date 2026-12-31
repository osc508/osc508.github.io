# `Bounds.Union`

```go
func (b *Bounds) Union(other *Bounds) *Bounds
```

Joins two rectangles into the smallest one that has both inside it, such as for a label and the field next to it.

One without cells doesn't count, so you can start with an empty one and add to it.
The same goes for `nil`. Without any other, the result is `nil`.

## See also

[`Bounds.Clip`](bounds-clip.md), [`Bounds`](bounds.md)
