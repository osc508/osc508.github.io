# `osc508_publish`

```c
enum osc508_error osc508_publish(struct osc508 *, const struct osc508_tree *);
```

Sends what has changed since the last tree. Call it after drawing a frame,
once the frame has been written to the terminal. It does nothing if nothing
has changed, or if no one wants trees. The tree is still the caller's.

After an error, the terminal still has the last tree that could be sent.
