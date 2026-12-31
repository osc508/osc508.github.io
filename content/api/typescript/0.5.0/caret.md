# `caret`

```typescript
function caret(text: string, index: number): Selection
```

Describes a caret in an element's text, with nothing selected.

A [`Selection`](selection.md) has two ends, and a caret has both of them in the same place. It's also counted in Unicode code points, which isn't how strings count here. With this, you give the place once, as an index into the string.

## Parameters

- `text`: The element's value.
- `index`: Where the caret is in it, as an index into the string.

## Example

```typescript
const field: Element = { key: "search", role: "textbox", label: "Search", value: text, selection: caret(text, cursor) }
```

## See also

[`Selection`](selection.md), [`codePointOffset`](codepointoffset.md), [`Element`](element.md)
