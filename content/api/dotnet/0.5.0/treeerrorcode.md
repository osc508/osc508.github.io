# `TreeErrorCode`

```csharp
public enum TreeErrorCode
{
    TooDeep,
    TooManyChildren,
    TooManyNodes,
    TooLarge,
}
```

What's wrong with a tree that can't be sent.

## Values

- `TooDeep`: The tree is more than 64 levels deep.
- `TooManyChildren`: An element has more than 2000 children.
- `TooManyNodes`: The tree has more elements than the terminal takes.
- `TooLarge`: The update is larger than the terminal takes.
