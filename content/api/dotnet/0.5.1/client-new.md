# `new Client`

```csharp
new Client(string name, Action<string> write)
```

Makes a client. It doesn't write anything to the terminal until you call [`Client.Start`](client-start.md).

## Parameters

- `name`: Your program's name, as people should hear it.
- `write`: Writes text to the terminal straight away, such as `Console.Write`. Nothing else can be written in the middle of one call's text, but other output can go between calls.



## Example

```csharp
var client = new Client("myapp", Console.Write);
client.OnDemand = app.Redraw;
client.OnAction = app.Act;
client.Start();
```

## Things to know

- Callbacks run while [`Client.Feed`](client-feed.md) is running. If your program has an event loop, have them add to it instead of drawing right away.
- Set the callbacks before you call [`Client.Start`](client-start.md). They're described on the page for [`Client`](client.md).
- Without a callback for actions, screen reader users can read your program's interface but can't act on it through the tree.

## See also

[`Client.Start`](client-start.md), [`Client.Feed`](client-feed.md), [`Client.Publish`](client-publish.md)
