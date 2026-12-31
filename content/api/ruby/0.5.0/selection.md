# `Selection`

```ruby
class OSC508::Selection < Data
  def self.new: (Integer anchor, Integer focus) -> instance
              | (anchor: Integer, focus: Integer) -> instance
end
```

A caret, when both ends are equal, or a selection, as indexes into an element's `value`. They count
characters, as `String#[]` and `String#length` do.

## Fields

### `anchor`

```ruby
anchor: Integer
```

Where the selection starts, which is the end that stays put while people change it. It can come after `focus`.

It's counted in characters from 0, as Ruby's own string indexes are.

### `focus`

```ruby
focus: Integer
```

Where the caret is, counted in the same way. It's the same as `anchor` when nothing is selected.
