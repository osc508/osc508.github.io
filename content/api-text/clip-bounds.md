Cuts an element's bounds to a rectangle, such as the screen or the pane that it's in.

Use it for anything that can be partly out of view, such as a long line in a pane that scrolls sideways. Terminals draw a screen reader's outline around the bounds, so the outline would cover other parts of the screen without this.

:::rust go typescript python dotnet java ruby
## Returns
:::

:::rust python
The part that's inside, or `None` if no cell of it is.
:::
:::go
The part that's inside, or `nil` if no cell of it is or if either is `nil`.
:::
:::typescript
The part that's inside, or `undefined` if no cell of it is or if either is `undefined`.
:::
:::dotnet java
The part that's inside, or `null` if no cell of it is.
:::
:::ruby
The part that's inside, or `nil` if no cell of it is.
:::
:::c
If no cell of the bounds is inside, the element has no bounds afterwards.
:::

## See also

{union-bounds}, {type.bounds}, {set-bounds}
