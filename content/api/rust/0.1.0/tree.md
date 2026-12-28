# `Tree`

```rust
pub struct Tree {
    pub root: Element,
    pub focus: String,
    pub region: Option<Region>,
    pub presentation: Presentation,
}
```

A program's whole interface, as it is on screen now.

## Fields

### `root`

```rust
pub root: Element
```

The outermost element.

### `focus`

```rust
pub focus: String
```

The key of the element the user's attention is on. Empty, or missing
from the tree, means the root.

### `region`

```rust
pub region: Option<Region>
```

The part of the screen an inline program draws in, which bounds are
relative to. `None` for a fullscreen program.

### `presentation`

```rust
pub presentation: Presentation
```

Whether the tree stands in for the terminal's text or adds to it.
