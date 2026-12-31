# `Region`

```ruby
class OSC508::Region < Data
  def self.new: (Integer rows, ?Integer? cursor) -> instance
              | (rows: Integer, ?cursor: Integer?) -> instance
end
```

The part of the screen an inline program draws in (§7.5). `cursor` is the region's row the cursor is
on after a frame, from 0. It's the last one if it's left out.

## Fields

### `rows`

```ruby
rows: Integer
```

How many rows of the screen your program draws in.

### `cursor`

```ruby
cursor: Integer?
```

Which of those rows the cursor is on once a frame is drawn, counted from 0. Leave it out if that's the last one, which is where most inline programs leave it.
