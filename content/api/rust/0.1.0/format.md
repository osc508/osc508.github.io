# `format`

```rust
pub fn format(tree: &Tree) -> String
```

Writes a tree out for a test to compare, one element to a line, without a
terminal (§11.5):

```text
group "Files"
  option "main.rs" selected 1/2 [click] *
```

The focus is marked with a star. Don't log the result: it has everything
that's on screen in it (§12.4).
