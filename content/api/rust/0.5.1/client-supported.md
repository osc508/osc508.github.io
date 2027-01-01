# `Client::supported`

```rust
pub fn supported(&self) -> Option<bool>
```

Says whether the terminal supports OSC 508.

You rarely need it. To decide whether to build a tree, check [`Client::wanted`](client-wanted.md) instead, which is only true when the terminal supports the protocol and something is reading trees.

## Returns

`Some(true)` if it does, `Some(false)` if it doesn't, or `None` if it hasn't answered yet. Some terminals that don't support it never answer, so don't wait for this.

## See also

[`Client::wanted`](client-wanted.md), [`Client::feed`](client-feed.md)
