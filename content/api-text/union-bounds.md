Joins two rectangles into the smallest one that has both inside it, such as for a label and the field next to it.

:::rust go typescript python dotnet java ruby
One without cells doesn't count, so you can start with an empty one and add to it.
:::
:::c
A rectangle without cells doesn't count, and an element without bounds gets this one. That way you can call it once for each part of an element.
:::
:::go
The same goes for `nil`. Without any other, the result is `nil`.
:::
:::typescript
The same goes for `undefined`. Without any other, the result is `undefined`.
:::

## See also

{clip-bounds}, {type.bounds}, {set-bounds}
