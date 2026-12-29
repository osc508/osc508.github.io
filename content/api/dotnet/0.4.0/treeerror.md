# `TreeError`

```csharp
public sealed record TreeError(TreeErrorCode Code)
{
    public string Message { get; }
}
```

Why a tree couldn't be sent. It nearly always means a bug in how the tree is built, because the terminal would turn the same tree down. The terminal keeps the last tree that could be sent.

[`Client.Publish`](client-publish.md) returns it. If it stopped your program instead, that would happen only to people whose assistive technology reads the tree.

## Properties

### `Code`

```csharp
TreeErrorCode Code
```

What's wrong with the tree. See [`TreeErrorCode`](treeerrorcode.md).

### `Message`

```csharp
public string Message { get; }
```

What's wrong, in words. It has none of the tree's text in it, so it's safe to log.
