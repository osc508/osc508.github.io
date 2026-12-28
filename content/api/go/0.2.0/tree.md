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

_Not described yet._

### `Focus`

```go
Focus string
```

Focus is the key of the element the user's attention is on. Empty, or
missing from the tree, means the root.

### `Presentation`

```go
Presentation Presentation
```

_Not described yet._

### `Region`

```go
Region *Region
```

Region is nil for fullscreen programs.
