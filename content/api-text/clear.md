Tells the terminal that your program has no tree for what's on screen now. Screen readers then go back to reading the terminal's text.

Call it when your program shows a screen that it can't describe yet. Without it, a screen reader goes on describing the last screen that you published.

When you have a tree again, call {publish} as usual.

:::rust go c
## Returns
:::

:::rust
`Ok(())`, or an {type.error} if the terminal can't be written to.
:::
:::go
`nil`, or the error from the `io.Writer` you gave {new}.
:::
:::c
`OSC508_OK`, or `OSC508_ERR_WRITE` if the terminal can't be written to.
:::

## Example

@example

## Things to know

- If the terminal has no tree, or nothing is reading trees, it does nothing.
- To hand the terminal to another program, call {suspend} instead.

## See also

{publish}, {suspend}
