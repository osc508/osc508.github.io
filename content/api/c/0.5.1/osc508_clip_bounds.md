# `osc508_clip_bounds`

```c
void osc508_clip_bounds(struct osc508_element *, int col, int row, int cols, int rows);
```

Cuts an element's bounds to a rectangle, such as the screen or the pane that it's in.

Use it for anything that can be partly out of view, such as a long line in a pane that scrolls sideways. Terminals draw a screen reader's outline around the bounds, so the outline would cover other parts of the screen without this.


If no cell of the bounds is inside, the element has no bounds afterwards.

## See also

[`osc508_union_bounds`](osc508_union_bounds.md), [`osc508_set_bounds`](osc508_set_bounds.md)
