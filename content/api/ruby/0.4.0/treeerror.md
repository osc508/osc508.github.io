# `TreeError`

```ruby
class OSC508::TreeError < StandardError
  def initialize: (tree_error_code code) -> void
end
```

Why a tree couldn't be sent. It nearly always means a bug in how the tree is built, because the terminal would turn the same tree down. The terminal keeps the last tree that could be sent.

Its `code` says which problem it is:

- `:too_deep`: elements are nested more than 64 levels deep.
- `:too_many_children`: one element has more than 2000 children.
- `:too_many_nodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `:too_large`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.
[`Client#publish`](client-publish.md) returns it. If it stopped your program instead, that would happen only to people whose assistive technology reads the tree.

## Fields

### `code`

```ruby
code: tree_error_code
```

What's wrong with the tree:

- `:too_deep`: elements are nested more than 64 levels deep.
- `:too_many_children`: one element has more than 2000 children.
- `:too_many_nodes`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `:too_large`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.
