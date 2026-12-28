# `osc508_supported`

```c
int osc508_supported(const struct osc508_client *);
```

Says whether the terminal supports OSC 508.

You rarely need it. To decide whether to build a tree, check [`osc508_wanted`](osc508_wanted.md) instead, which is only true when the terminal supports the protocol and something is reading trees.

## Returns

1 if it does, 0 if it doesn't, or -1 if it hasn't answered yet.

## See also

[`osc508_wanted`](osc508_wanted.md), [`osc508_start`](osc508_start.md), [`osc508_feed`](osc508_feed.md)
