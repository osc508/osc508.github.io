# `Region`

```go
type Region struct {
	Rows int `json:"rows"`

	Cursor *int `json:"cursor,omitempty"`
}
```

Region is the part of the screen an inline program draws in: Rows rows, of
which the cursor is on row Cursor once a frame is drawn (§7.5). Bounds are
relative to the region's top row.

## Fields

### `Rows`

```go
Rows int
```

_Not described yet._

### `Cursor`

```go
Cursor *int
```

Cursor is 0-based. Nil means the last row, Rows - 1, which is where most
inline programs leave it.
