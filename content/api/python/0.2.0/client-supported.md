# `Client.supported`

```python
@property
def supported(self) -> bool | None
```

Says whether the terminal supports OSC 508.

You rarely need it. To decide whether to build a tree, check [`Client.wanted`](client-wanted.md) instead, which is only true when the terminal supports the protocol and something is reading trees.

## Returns

`True` if it does, `False` if it doesn't, or `None` if it hasn't answered yet.

## See also

[`Client.wanted`](client-wanted.md), [`Client.start`](client-start.md), [`Client.feed`](client-feed.md)
