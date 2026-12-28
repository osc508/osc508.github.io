# `osc508_clear`

```c
enum osc508_error osc508_clear(struct osc508_client *);
```

Tells the terminal that your program has no tree for what's on screen now. Screen readers then go back to reading the terminal's text.

Call it when your program shows a screen that it can't describe yet. Without it, a screen reader goes on describing the last screen that you published.

When you have a tree again, call [`osc508_publish`](osc508_publish.md) as usual.

## Returns

`OSC508_OK`, or `OSC508_ERR_WRITE` if the terminal can't be written to.

## Example

```c
draw_chart();
osc508_clear(client);
```

## Things to know

- If the terminal has no tree, or nothing is reading trees, it does nothing.
- To hand the terminal to another program, call [`osc508_suspend`](osc508_suspend.md) instead.

## See also

[`osc508_publish`](osc508_publish.md), [`osc508_suspend`](osc508_suspend.md)
