# `Client::clear`

```rust
pub fn clear(&self) -> Result<(), Error>
```

Tells the terminal that your program has no tree for what's on screen now. Screen readers then go back to reading the terminal's text.

Call it when your program shows a screen that it can't describe yet. Without it, a screen reader goes on describing the last screen that you published.

When you have a tree again, call [`Client::publish`](client-publish.md) as usual.

## Returns

`Ok(())`, or an [`Error`](error.md) if the terminal can't be written to.

## Example

```rust
draw_chart();
client.clear()?;
```

## Things to know

- If the terminal has no tree, or nothing is reading trees, it does nothing.
- To hand the terminal to another program, call [`Client::suspend`](client-suspend.md) instead.

## See also

[`Client::publish`](client-publish.md), [`Client::suspend`](client-suspend.md)
