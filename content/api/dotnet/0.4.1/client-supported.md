# `Client.Supported`

```csharp
public bool? Supported { get; }
```

Says whether the terminal supports OSC 508.

You rarely need it. To decide whether to build a tree, check [`Client.Wanted`](client-wanted.md) instead, which is only true when the terminal supports the protocol and something is reading trees.

## Returns

`true` if it does, `false` if it doesn't, or `null` if it hasn't answered yet.

## See also

[`Client.Wanted`](client-wanted.md), [`Client.Start`](client-start.md), [`Client.Feed`](client-feed.md)
