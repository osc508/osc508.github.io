# `Bounds`

```ruby
class OSC508::Bounds < Data
  def self.new: (Integer col, Integer row, Integer cols, Integer rows) -> instance
              | (col: Integer, row: Integer, cols: Integer, rows: Integer) -> instance
end
```

A rectangle of cells, relative to the program's region: the whole screen for a fullscreen program.
Terminals use it to show what a screen reader is reading, so give it to the focused element and to
those that take actions. `col` and `row` count from 0.

## Fields

### `col`

```ruby
col: Integer
```

The column of its left edge, counted from 0.

### `row`

```ruby
row: Integer
```

The row of its top edge, counted from 0.

### `cols`

```ruby
cols: Integer
```

How many columns wide it is.

### `rows`

```ruby
rows: Integer
```

How many rows tall it is.
