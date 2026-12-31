# `Caret`

```go
func Caret(codePoints int) *Selection
```

Describes a caret in an element's text, with nothing selected.

A [`Selection`](selection.md) has two ends, and a caret has both of them in the same place. With this, you give the place once.

## Parameters

- `codePoints`: How many characters are before the caret. It isn't an index into the string, which counts bytes. [`SelectionFromBytes`](selectionfrombytes.md) takes those.

## Example

```go
field := &osc508.Element{
	Key: "search", Role: osc508.RoleTextbox, Label: "Search",
	Value:     before + after,
	Selection: osc508.Caret(utf8.RuneCountInString(before)),
}
```

## See also

[`Selection`](selection.md), [`SelectionFromBytes`](selectionfrombytes.md), [`Element`](element.md)
