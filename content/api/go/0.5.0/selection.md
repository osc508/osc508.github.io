# `Selection`

```go
type Selection struct {
	Anchor int `json:"anchor"`
	Focus  int `json:"focus"`
}
```

Selection is a caret, when both ends are equal, or a selection, counted in
code points into Value.

## Fields

### `Anchor`

```go
Anchor int
```

Where the selection starts, which is the end that stays put while people change it. It can come after `Focus`.

It's counted in Unicode code points from 0, not in bytes. [`SelectionFromBytes`](selectionfrombytes.md) converts from indexes in a string.

### `Focus`

```go
Focus int
```

Where the caret is, counted in the same way. It's the same as `Anchor` when nothing is selected.
