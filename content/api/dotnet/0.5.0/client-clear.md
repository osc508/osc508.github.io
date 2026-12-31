# `Client.Clear`

```csharp
public void Clear()
```

Tells the terminal that your program has no tree for what's on screen now. Screen readers then go back to reading the terminal's text.

Call it when your program shows a screen that it can't describe yet. Without it, a screen reader goes on describing the last screen that you published.

When you have a tree again, call [`Client.Publish`](client-publish.md) as usual.



## Example

```csharp
drawChart();
client.Clear();
```

## Things to know

- If the terminal has no tree, or nothing is reading trees, it does nothing.
- To hand the terminal to another program, call [`Client.Suspend`](client-suspend.md) instead.

## See also

[`Client.Publish`](client-publish.md), [`Client.Suspend`](client-suspend.md)
