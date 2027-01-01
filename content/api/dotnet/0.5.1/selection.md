# `Selection`

```csharp
public readonly record struct Selection(int Anchor, int Focus)
```

A caret, when both ends are equal, or a selection in an element's `Element.Value`.

The protocol counts in code points. An index into a .NET string counts UTF-16 units, which is different
after characters like emoji, so convert with [`Selection.FromIndexes`](selection-fromindexes.md) and [`Selection.ToIndexes`](selection-toindexes.md).

## Properties

### `Anchor`

```csharp
int Anchor
```

Where the selection starts, which is the end that stays put while people change it. It can come after `Focus`.

It's counted in Unicode code points from 0, which isn't how .NET strings count. [`Selection.FromIndexes`](selection-fromindexes.md) converts from indexes in a string.

### `Focus`

```csharp
int Focus
```

Where the caret is, counted in the same way. It's the same as `Anchor` when nothing is selected.
