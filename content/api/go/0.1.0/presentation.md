# `Presentation`

```go
type Presentation string
```

Presentation says what the tree does to the terminal's text (§11.3).

## Values

- `PresentationReplace Presentation = "replace"`: PresentationReplace makes the tree stand in for the cells. The default.
- `PresentationSupplement Presentation = "supplement"`: PresentationSupplement adds the tree to the cells.
