# `Bounds`

```go
type Bounds struct {
	Col, Row, Cols, Rows int
}
```

Bounds is a rectangle of cells, relative to the program's region: the whole
screen for a fullscreen program. Terminals use it to show what a screen reader
is reading, so give it to the focused element and to those that take actions.

## Fields

### `Col`

```go
Col int
```

The column of its left edge, counted from 0.

### `Row`

```go
Row int
```

The row of its top edge, counted from 0.

### `Cols`

```go
Cols int
```

How many columns wide it is.

### `Rows`

```go
Rows int
```

How many rows tall it is.
