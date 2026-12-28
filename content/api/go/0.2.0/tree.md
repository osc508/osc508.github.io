# `Tree`

```go
type Tree struct {
	Root *Element

	Focus        string
	Presentation Presentation

	Region *Region
}
```

Tree is a program's whole interface, as it is on screen now.

## Fields

### `Root`

```go
Root *Element
```

The element that everything else is inside.

### `Focus`

```go
Focus string
```

The key of the element that the keyboard is on, such as the current item in a list. A screen reader reads it when it changes. If you leave it out, or nothing in the tree has that key, the focus is on the root.

### `Presentation`

```go
Presentation Presentation
```

Whether the tree takes the place of the terminal's own text or adds to it. Replacing is the default, and suits a program that fills the screen. Adding suits one that mostly prints output and has a small interactive part, such as a prompt with a menu. See [`Presentation`](presentation.md).

### `Region`

```go
Region *Region
```

The part of the screen that your program draws in, if it doesn't fill the screen. [`Bounds`](bounds.md) are counted from its top row. See [`Region`](region.md).
