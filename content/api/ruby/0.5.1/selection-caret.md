# `Selection.caret`

```ruby
def self.caret: (Integer index) -> instance
```

Describes a caret in an element's text, with nothing selected.

A [`Selection`](selection.md) has two ends, and a caret has both of them in the same place. With this, you give the place once.

## Parameters

- `index`: Where the caret is, as an index into the element's value.

## Example

```ruby
field = OSC508::Element.new(
  :textbox, key: "search", label: "Search", value: text, selection: OSC508::Selection.caret(cursor)
)
```

## See also

[`Selection`](selection.md), [`Element`](element.md)
