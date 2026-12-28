# `Presentation`

```rust
pub enum Presentation {
    Replace,
    Supplement,
}
```

What a tree does to the terminal's own text (§11.3).

## Values

- `Replace`: The tree stands in for the text, for fullscreen programs.
- `Supplement`: The tree adds to the text, for programs that are mostly output.
