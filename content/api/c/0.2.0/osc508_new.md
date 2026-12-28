# `osc508_new`

```c
struct osc508_client *osc508_new(int in, int out, const struct osc508_options *);
```

Makes a client that reads the terminal from the file descriptor in, and
writes to out. The options are copied, except for user. Nothing is written
until [`osc508_start`](osc508_start.md). Returns NULL without memory for it.

in is only read by [`osc508_suspend`](osc508_suspend.md) and [`osc508_close`](osc508_close.md). Everything else comes
through [`osc508_feed`](osc508_feed.md).
