# `Element`

```go
type Element struct {
	Key string

	Role  Role
	Label string

	Value       string
	Description string
	Placeholder string
	Lang        string

	Actions       []ActionName
	CustomActions []CustomAction

	Selected State
	Checked  State
	Expanded State
	Pressed  State

	Busy     bool
	Disabled bool
	Required bool
	Invalid  bool

	Protected       bool
	Multiline       bool
	Multiselectable bool
	ReadOnly        bool

	Num, Min, Max, Step *float64

	Pos, Size  int
	Level      int
	Rows, Cols int

	Row, Col *int

	Live      Live
	Selection *Selection
	Bounds    *Bounds

	LabelledBy       []string
	DescribedBy      []string
	Controls         []string
	ActiveDescendant string

	Children []*Element
}
```

Element is one control and what's inside it (§7.3). The zero value of a
field leaves it out.

## Fields

### `Key`

```go
Key string
```

Key names the element, and has to be the same from one tree to the
next for the terminal to see it as the same element. Use something that
belongs to the thing shown, such as a file's path, rather than its row.
Keys are unique in the whole tree. An element with no key is named after
its parent and place in it, and so is one whose key is already taken.

### `Role`

```go
Role Role
```

_Not described yet._

### `Label`

```go
Label string
```

_Not described yet._

### `Value`

```go
Value string
```

Value is the element's text. An empty one is sent only for a textbox, a
searchbox, and an element with a Selection or with ActionSetValue and no
Num. A combobox that the user types in needs one of those, or the terminal
takes it for one that only opens a menu.

### `Description`

```go
Description string
```

_Not described yet._

### `Placeholder`

```go
Placeholder string
```

_Not described yet._

### `Lang`

```go
Lang string
```

_Not described yet._

### `Actions`

```go
Actions []ActionName
```

Actions the element accepts. The terminal offers no others.

### `CustomActions`

```go
CustomActions []CustomAction
```

_Not described yet._

### `Selected`

```go
Selected State
```

_Not described yet._

### `Checked`

```go
Checked State
```

_Not described yet._

### `Expanded`

```go
Expanded State
```

_Not described yet._

### `Pressed`

```go
Pressed State
```

_Not described yet._

### `Busy`

```go
Busy bool
```

_Not described yet._

### `Disabled`

```go
Disabled bool
```

_Not described yet._

### `Required`

```go
Required bool
```

_Not described yet._

### `Invalid`

```go
Invalid bool
```

_Not described yet._

### `Protected`

```go
Protected bool
```

Protected is for a secret. Its value is never sent (§12.3).

### `Multiline`

```go
Multiline bool
```

_Not described yet._

### `Multiselectable`

```go
Multiselectable bool
```

_Not described yet._

### `ReadOnly`

```go
ReadOnly bool
```

_Not described yet._

### `Num`

```go
Num *float64
```

_Not described yet._

### `Min`

```go
Min *float64
```

_Not described yet._

### `Max`

```go
Max *float64
```

_Not described yet._

### `Step`

```go
Step *float64
```

_Not described yet._

### `Pos`

```go
Pos int
```

Pos is 1-based. Size may be more than the elements present, for long
lists that only include what's on screen.

### `Size`

```go
Size int
```

Pos is 1-based. Size may be more than the elements present, for long
lists that only include what's on screen.

### `Level`

```go
Level int
```

_Not described yet._

### `Rows`

```go
Rows int
```

_Not described yet._

### `Cols`

```go
Cols int
```

_Not described yet._

### `Row`

```go
Row *int
```

Row and Col are 0-based.

### `Col`

```go
Col *int
```

Row and Col are 0-based.

### `Live`

```go
Live Live
```

_Not described yet._

### `Selection`

```go
Selection *Selection
```

_Not described yet._

### `Bounds`

```go
Bounds *Bounds
```

_Not described yet._

### `LabelledBy`

```go
LabelledBy []string
```

Keys of other elements in the tree.

### `DescribedBy`

```go
DescribedBy []string
```

_Not described yet._

### `Controls`

```go
Controls []string
```

_Not described yet._

### `ActiveDescendant`

```go
ActiveDescendant string
```

_Not described yet._

### `Children`

```go
Children []*Element
```

_Not described yet._
