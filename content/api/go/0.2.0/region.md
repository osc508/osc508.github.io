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

How many rows of the screen your program draws in.

### `Cursor`

```go
Cursor *int
```

Which of those rows the cursor is on once a frame is drawn, counted from 0. Leave it out if that's the last one, which is where most inline programs leave it.
