# `Selection::caret`

```rust
pub const fn caret(code_points: usize) -> Self
```

Describes a caret in an element's text, with nothing selected.

A [`Selection`](selection.md) has two ends, and a caret has both of them in the same place. With this, you give the place once.

## Parameters

- `code_points`: How many characters are before the caret. It isn't an index into the string, which counts bytes. [`Selection::from_bytes`](selection-from_bytes.md) takes those.

## Example

```rust
let field = Element {
    label: Some("Search".into()),
    value: Some([before, after].concat()),
    selection: Some(Selection::caret(before.chars().count())),
    ..Element::new(Role::Textbox, "search")
};
```

## See also

[`Selection`](selection.md), [`Selection::from_bytes`](selection-from_bytes.md), [`Element`](element.md)
