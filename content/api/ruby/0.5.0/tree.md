# `Tree`

```ruby
class OSC508::Tree < Data
  def self.new: (
    Element root,
    ?focus: key?,
    ?presentation: presentation,
    ?region: Region?
  ) -> instance
end
```

A program's whole interface, as it is on screen now.

## Fields

### `root`

```ruby
root: Element
```

The element that everything else is inside.

### `focus`

```ruby
focus: key?
```

The key of the element that the keyboard is on, such as the current item in a list. A screen reader reads it when it changes. If you leave it out, or nothing in the tree has that key, the focus is on the root.

### `presentation`

```ruby
presentation: presentation
```

Whether the tree takes the place of the terminal's own text or adds to it. Replacing is the default, and suits a program that fills the screen. Adding suits one that mostly prints output and has a small interactive part, such as a prompt with a menu. See [`presentation`](presentation.md).

### `region`

```ruby
region: Region?
```

The part of the screen that your program draws in, if it doesn't fill the screen. [`Bounds`](bounds.md) are counted from its top row. See [`Region`](region.md).
