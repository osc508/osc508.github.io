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

The element that everything else is inside.

### `focus`

```rust
pub focus: String
```

The key of the element that the keyboard is on, such as the current item in a list. A screen reader reads it when it changes. If you leave it out, or nothing in the tree has that key, the focus is on the root.

### `region`

```rust
pub region: Option<Region>
```

The part of the screen that your program draws in, if it doesn't fill the screen. [`Bounds`](bounds.md) are counted from its top row. See [`Region`](region.md).

### `presentation`

```rust
pub presentation: Presentation
```

Whether the tree takes the place of the terminal's own text or adds to it. Replacing is the default, and suits a program that fills the screen. Adding suits one that mostly prints output and has a small interactive part, such as a prompt with a menu. See [`Presentation`](presentation.md).
