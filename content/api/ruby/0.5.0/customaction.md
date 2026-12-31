# `CustomAction`

```ruby
class OSC508::CustomAction < Data
  def self.new: (Integer id, String label) -> instance
              | (id: Integer, label: String) -> instance
end
```

An action of the program's own (§9.2). The `id` is from 1 to 65535.

## Fields

### `id`

```ruby
id: Integer
```

A number from 1 to 65535 that tells the action apart from the element's others. Your program gets it back when someone chooses the action. An action with any other number isn't sent.

### `label`

```ruby
label: String
```

What the action does, in the words that people choose it by, such as "Stage file".
