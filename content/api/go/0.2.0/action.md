# `Action`

```go
type Action struct {
	Key  string
	Name ActionName

	CustomID int

	Value string
	Num   *float64

	Selection Selection
}
```

Action is something a consumer asked the program to do.

## Fields

### `Key`

```go
Key string
```

The key of the element to act on. It's always one that was in the last tree you published.

### `Name`

```go
Name ActionName
```

What to do to it. It's always something that the element listed. See [`ActionName`](actionname.md).

### `CustomID`

```go
CustomID int
```

CustomID is set for ActionCustom.

### `Value`

```go
Value string
```

Value or Num is set for ActionSetValue, depending on the element. Value has
no control characters, except for line breaks and tabs if the element is
multiline.

### `Num`

```go
Num *float64
```

The number to change the element to, when someone sets the value of something with a number, such as a slider.

### `Selection`

```go
Selection Selection
```

Selection is set for ActionSetSelection.
