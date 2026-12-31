Describes a caret in an element's text, with nothing selected.

:::go python ruby rust
A {type.selection} has two ends, and a caret has both of them in the same place. With this, you give the place once.
:::
:::typescript dotnet java
A {type.selection} has two ends, and a caret has both of them in the same place. It's also counted in Unicode code points, which isn't how strings count here. With this, you give the place once, as an index into the string.
:::

## Parameters

:::rust
- `code_points`: How many characters are before the caret. It isn't an index into the string, which counts bytes. {code-point-offset} takes those.
:::
:::go
- `codePoints`: How many characters are before the caret. It isn't an index into the string, which counts bytes. {code-point-offset} takes those.
:::
:::typescript
- `text`: The element's value.
- `index`: Where the caret is in it, as an index into the string.
:::
:::dotnet java
- `value`: The element's value.
- `index`: Where the caret is in it, as an index into the string.
:::
:::python ruby
- `index`: Where the caret is, as an index into the element's value.
:::

## Example

@example

## See also

{type.selection}, {code-point-offset}, {type.element}
