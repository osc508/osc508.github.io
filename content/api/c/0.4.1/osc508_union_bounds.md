# `osc508_union_bounds`

```c
void osc508_union_bounds(struct osc508_element *, int col, int row, int cols, int rows);
```

Joins two rectangles into the smallest one that has both inside it, such as for a label and the field next to it.

A rectangle without cells doesn't count, and an element without bounds gets this one. That way you can call it once for each part of an element.

## See also

[`osc508_clip_bounds`](osc508_clip_bounds.md), [`osc508_set_bounds`](osc508_set_bounds.md)
