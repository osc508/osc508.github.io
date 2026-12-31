# `osc508_set_bounds`

```c
void osc508_set_bounds(struct osc508_element *, int col, int row, int cols, int rows);
```

A rectangle of cells, relative to the program's region: the whole screen for
a fullscreen program. Terminals use it to show what a screen reader is
reading, so give it to the focused element and to those that take actions.
