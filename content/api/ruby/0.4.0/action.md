# `Action`

```ruby
class OSC508::Action < Data
  def self.new: (
    key: key,
    name: action_name,
    ?custom_id: Integer?,
    ?value: String?,
    ?num: (Integer | Float)?,
    ?selection: Selection?
  ) -> instance
end
```

Something a consumer, such as a screen reader, asked the program to do.

## Fields

### `key`

```ruby
key: key
```

The key of the element to act on. It's always one that was in the last tree you published.

### `name`

```ruby
name: action_name
```

What to do to it. It's always something that the element listed. See [`action_name`](action_name.md).

### `custom_id`

```ruby
custom_id: Integer?
```

For `:custom`, the id of one of the element's `custom_actions`.

### `value`

```ruby
value: String?
```

For `:set_value`, unless `num` is there. It has no control characters, except for line breaks and
tabs if the element is multiline.

### `num`

```ruby
num: (Integer | Float)?
```

The number to change the element to, when someone sets the value of something with a number, such as a slider.

### `selection`

```ruby
selection: Selection?
```

For `:set_selection`.
