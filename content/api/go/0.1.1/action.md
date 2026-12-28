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

Key is the key of the element to act on.

### `Name`

```go
Name ActionName
```

_Not described yet._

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

_Not described yet._

### `Selection`

```go
Selection Selection
```

Selection is set for ActionSetSelection.
