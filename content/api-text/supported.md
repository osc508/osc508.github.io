Says whether the terminal supports OSC 508.

You rarely need it. To decide whether to build a tree, check {wanted} instead, which is only true when the terminal supports the protocol and something is reading trees.

:::go typescript python dotnet java ruby rust c
## Returns
:::

:::rust
`Some(true)` if it does, `Some(false)` if it doesn't, or `None` if it hasn't answered yet. Some terminals that don't support it never answer, so don't wait for this.
:::
:::go
- `supported`: whether the terminal supports it. `false` until it answers.
- `answered`: whether it has answered yet.
:::
:::typescript
`true` if it does, `false` if it doesn't, or `undefined` if it hasn't answered yet.
:::
:::python
`True` if it does, `False` if it doesn't, or `None` if it hasn't answered yet.
:::
:::dotnet java
`true` if it does, `false` if it doesn't, or `null` if it hasn't answered yet.
:::
:::ruby
`true` if it does, `false` if it doesn't, or `nil` if it hasn't answered yet.
:::
:::c
1 if it does, 0 if it doesn't, or -1 if it hasn't answered yet.
:::

## See also

{wanted}, {start}, {feed}
