# `Checked`

```csharp
public readonly record struct Checked
{
    public static Checked False { get; }
    public static Checked True { get; }
    public static Checked Mixed { get; }
}
```

Whether something is checked. A `bool` converts to one, so `Checked = done` works.
The third state is `Mixed`.

## Properties

### `False`

```csharp
public static Checked False { get; }
```

It isn't checked, but can be.

### `True`

```csharp
public static Checked True { get; }
```

It's checked.

### `Mixed`

```csharp
public static Checked Mixed { get; }
```

Some of what it stands for is checked.

This is only for a `checkbox` or `menuitemcheckbox` that stands for several others, when only
some of them are checked (§7.3). Terminals take it for false on a `radio`, `menuitemradio` or
`switch`.
