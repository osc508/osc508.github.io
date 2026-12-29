# `ActionRequest`

```csharp
public sealed record ActionRequest(string Key, ActionName Name)
{
    public int? CustomId { get; init; }
    public string? Value { get; init; }
    public double? Num { get; init; }
    public Selection? Selection { get; init; }
}
```

Something a consumer asked the program to do.

## Properties

### `Key`

```csharp
string Key
```

The key of the element to act on. It's always one that was in the last tree you published.

### `Name`

```csharp
ActionName Name
```

What to do to it. It's always something that the element listed. See [`ActionName`](actionname.md).

### `CustomId`

```csharp
public int? CustomId { get; init; }
```

For `ActionName.Custom`, the id of one of the element's
`Element.CustomActions`.

### `Value`

```csharp
public string? Value { get; init; }
```

For `ActionName.SetValue`, unless `Num` is there. It has no control characters,
except for line breaks and tabs if the element is multiline.

### `Num`

```csharp
public double? Num { get; init; }
```

The number to change the element to, when someone sets the value of something with a number, such as a slider.

### `Selection`

```csharp
public Selection? Selection { get; init; }
```

For `ActionName.SetSelection`.
