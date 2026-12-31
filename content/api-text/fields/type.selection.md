## anchor

Where the selection starts, which is the end that stays put while people change it. It can come after `{.focus}`.

:::rust go
It's counted in Unicode code points from 0, not in bytes. {code-point-offset} converts from indexes in a string.
:::
:::typescript
It's counted in Unicode code points from 0, which isn't how JavaScript counts. {code-point-offset} converts from an index in a string.
:::
:::python
It's counted in characters from 0, as Python's own string indexes are.
:::
:::dotnet
It's counted in Unicode code points from 0, which isn't how .NET strings count. {code-point-offset} converts from indexes in a string.
:::
:::java
It's counted in Unicode code points from 0, which isn't how Java strings count. {code-point-offset} converts from indexes in a string.
:::
:::ruby
It's counted in characters from 0, as Ruby's own string indexes are.
:::

## focus

Where the caret is, counted in the same way. It's the same as `{.anchor}` when nothing is selected.
