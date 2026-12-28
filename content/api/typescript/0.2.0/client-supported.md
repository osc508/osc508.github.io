# `Client.supported`

```typescript
get supported(): boolean | undefined
```

Says whether the terminal supports OSC 508.

You rarely need it. To decide whether to build a tree, check [`Client.wanted`](client-wanted.md) instead, which is only true when the terminal supports the protocol and something is reading trees.

## Returns

`true` if it does, `false` if it doesn't, or `undefined` if it hasn't answered yet.

## See also

[`Client.wanted`](client-wanted.md), [`Client.start`](client-start.md), [`Client.feed`](client-feed.md)
