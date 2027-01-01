# `Tree`

```csharp
public sealed class Tree(Element root)
{
    public Element Root { get; set; }
    public string? Focus { get; set; }
    public Presentation Presentation { get; set; }
    public Region? Region { get; set; }
}
```

A program's whole interface, as it is on screen now.

## Properties

### `Root`

```csharp
public Element Root { get; set; }
```

The element that everything else is inside.

### `Focus`

```csharp
public string? Focus { get; set; }
```

The key of the element that the keyboard is on, such as the current item in a list. A screen reader reads it when it changes. If you leave it out, or nothing in the tree has that key, the focus is on the root.

### `Presentation`

```csharp
public Presentation Presentation { get; set; }
```

Whether the tree takes the place of the terminal's own text or adds to it. Replacing is the default, and suits a program that fills the screen. Adding suits one that mostly prints output and has a small interactive part, such as a prompt with a menu. See [`Presentation`](presentation.md).

### `Region`

```csharp
public Region? Region { get; set; }
```

The part of the screen that your program draws in, if it doesn't fill the screen. [`Bounds`](bounds.md) are counted from its top row. See [`Region`](region.md).
