# `Client.Wanted`

```csharp
public bool Wanted { get; }
```

Says whether anything is reading your program's tree now, such as a screen reader. Check it before you build a tree, so that your program does no extra work when nothing is.

It's quick enough to check on every frame. The answer can change while your program runs, for example when someone turns their screen reader on.

## Example

```csharp
if (client.Wanted && client.Publish(tree()) is { } error)
    log(error);
```

## Things to know

- It's false until the terminal has said that it supports OSC 508, and while the client is suspended.
- It doesn't say that a screen reader is running. Other tools read trees too, such as AI agents and tests.

## See also

[`Client.Publish`](client-publish.md), [`Client.Supported`](client-supported.md), [`Client.Feed`](client-feed.md)
