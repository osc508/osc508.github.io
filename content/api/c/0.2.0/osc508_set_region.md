# `osc508_set_region`

```c
void osc508_set_region(struct osc508_tree *, int rows, int cursor);
```

The rows that an inline program draws in, and which of them the cursor is on
once a frame is drawn, counted from 0 (§7.5). -1 means the last one, where
most inline programs leave it. A fullscreen program has no region.
