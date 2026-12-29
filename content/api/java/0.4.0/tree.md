# `Tree`

```java
public final class Tree {
    public Tree(Element root)
    public Tree root(Element root)
    public Tree focus(@Nullable String focus)
    public Tree presentation(Presentation presentation)
    public Tree region(@Nullable Region region)
}
```

A program's whole interface, as it is on screen now.

## Properties

### `root`

```java
public Tree root(Element root)
public Element root()
```

The element that everything else is inside.

### `focus`

```java
public Tree focus(@Nullable String focus)
public @Nullable String focus()
```

The key of the element that the keyboard is on, such as the current item in a list. A screen reader reads it when it changes. If you leave it out, or nothing in the tree has that key, the focus is on the root.

### `presentation`

```java
public Tree presentation(Presentation presentation)
public Presentation presentation()
```

Whether the tree takes the place of the terminal's own text or adds to it. Replacing is the default, and suits a program that fills the screen. Adding suits one that mostly prints output and has a small interactive part, such as a prompt with a menu. See [`Presentation`](presentation.md).

### `region`

```java
public Tree region(@Nullable Region region)
public @Nullable Region region()
```

The part of the screen that your program draws in, if it doesn't fill the screen. [`Bounds`](bounds.md) are counted from its top row. See [`Region`](region.md).
