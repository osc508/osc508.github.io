# `Element`

```rust
pub struct Element {
    pub key: String,
    pub children: Vec<Element>,
    pub role: Role,
    pub label: Option<String>,
    pub value: Option<String>,
    pub description: Option<String>,
    pub placeholder: Option<String>,
    pub lang: Option<String>,
    pub actions: Vec<ActionName>,
    pub custom_actions: Vec<CustomAction>,
    pub selected: Option<bool>,
    pub checked: Option<Checked>,
    pub pressed: Option<bool>,
    pub expanded: Option<bool>,
    pub busy: bool,
    pub disabled: bool,
    pub required: bool,
    pub invalid: bool,
    pub protected: bool,
    pub multiline: bool,
    pub multiselectable: bool,
    pub readonly: bool,
    pub num: Option<f64>,
    pub min: Option<f64>,
    pub max: Option<f64>,
    pub step: Option<f64>,
    pub pos: Option<usize>,
    pub size: Option<usize>,
    pub level: Option<usize>,
    pub rows: Option<usize>,
    pub cols: Option<usize>,
    pub row: Option<usize>,
    pub col: Option<usize>,
    pub live: Option<Live>,
    pub bounds: Option<[u16; 4]>,
    pub selection: Option<Selection>,
    pub labelled_by: Vec<String>,
    pub described_by: Vec<String>,
    pub controls: Vec<String>,
    pub active_descendant: Option<String>,
}
```

One control, and what's inside it (§7.3). Empty text isn't sent, except for
`value`, and neither are counts of 0.

## Fields

### `key`

```rust
pub key: String
```

Names the element, and has to be the same from one tree to the next for
the terminal to see it as the same element. Use something that belongs to
the thing shown, such as a file's path, rather than its row. Keys are
unique in the whole tree, and aren't sent. An element with an empty one
is named after its parent and its place in it, and so is one whose key is
already taken.

### `children`

```rust
pub children: Vec<Element>
```

What's inside it, in reading order.

### `role`

```rust
pub role: Role
```

What it is.

### `label`

```rust
pub label: Option<String>
```

Its name.

### `value`

```rust
pub value: Option<String>
```

What it holds, such as a text field's text.

### `description`

```rust
pub description: Option<String>
```

More about it than its name.

### `placeholder`

```rust
pub placeholder: Option<String>
```

What a text field shows while it's empty.

### `lang`

```rust
pub lang: Option<String>
```

Its language, as a BCP 47 tag, when it's not its parent's.

### `actions`

```rust
pub actions: Vec<ActionName>
```

What can be done to it. The terminal offers nothing else.

### `custom_actions`

```rust
pub custom_actions: Vec<CustomAction>
```

What else can be done to it.

### `selected`

```rust
pub selected: Option<bool>
```

Whether it's selected. `None` if it can't be.

### `checked`

```rust
pub checked: Option<Checked>
```

Whether it's checked. `None` if it can't be.

### `pressed`

```rust
pub pressed: Option<bool>
```

Whether a toggle button is down. `None` for other elements.

### `expanded`

```rust
pub expanded: Option<bool>
```

Whether it's open. `None` if it doesn't open.

### `busy`

```rust
pub busy: bool
```

Whether it's loading.

### `disabled`

```rust
pub disabled: bool
```

Whether it can't be used now.

### `required`

```rust
pub required: bool
```

Whether it has to be filled in.

### `invalid`

```rust
pub invalid: bool
```

Whether what's in it isn't valid.

### `protected`

```rust
pub protected: bool
```

Whether it holds a secret. Its value is never sent.

### `multiline`

```rust
pub multiline: bool
```

Whether its value can have more than one line.

### `multiselectable`

```rust
pub multiselectable: bool
```

Whether several of the things in it can be selected.

### `readonly`

```rust
pub readonly: bool
```

Whether its value can't be changed.

### `num`

```rust
pub num: Option<f64>
```

A slider's or progress bar's value.

### `min`

```rust
pub min: Option<f64>
```

The least that `num` can be.

### `max`

```rust
pub max: Option<f64>
```

The most that `num` can be.

### `step`

```rust
pub step: Option<f64>
```

How much `num` changes at a time.

### `pos`

```rust
pub pos: Option<usize>
```

Its place in its list, from 1.

### `size`

```rust
pub size: Option<usize>
```

How long its list is, with what isn't on screen.

### `level`

```rust
pub level: Option<usize>
```

How deep it is in a tree, or a heading's level, from 1.

### `rows`

```rust
pub rows: Option<usize>
```

How many rows a table has.

### `cols`

```rust
pub cols: Option<usize>
```

How many columns a table has.

### `row`

```rust
pub row: Option<usize>
```

The row that a cell is in, from 0.

### `col`

```rust
pub col: Option<usize>
```

The column that a cell is in, from 0.

### `live`

```rust
pub live: Option<Live>
```

How changes to it are announced.

### `bounds`

```rust
pub bounds: Option<[u16; 4]>
```

Where it is on screen: `[col, row, cols, rows]` in cells, from the
program's top-left cell (§7.5). Terminals use it to show what a screen
reader is reading, so send it for the focused element and for elements
that take actions.

### `selection`

```rust
pub selection: Option<Selection>
```

The caret or selection in its value.

### `labelled_by`

```rust
pub labelled_by: Vec<String>
```

The keys of the elements that name it.

### `described_by`

```rust
pub described_by: Vec<String>
```

The keys of the elements that describe it.

### `controls`

```rust
pub controls: Vec<String>
```

The keys of the elements it controls.

### `active_descendant`

```rust
pub active_descendant: Option<String>
```

The key of its active descendant, when that isn't the tree's focus.
