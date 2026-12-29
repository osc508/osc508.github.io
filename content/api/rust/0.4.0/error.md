# `Error`

```rust
pub enum Error {
    TooDeep,
    TooManyNodes,
    TooManyChildren,
    TooLarge,
    Write,
}
```

Why a tree couldn't be sent. It nearly always means a bug in how the tree is built, because the terminal would turn the same tree down. The terminal keeps the last tree that could be sent.

[`Client::publish`](client-publish.md) returns it.

## Values

- `TooDeep`: It's nested too deeply.
- `TooManyNodes`: It has more nodes than the terminal takes.
- `TooManyChildren`: An element has too many children.
- `TooLarge`: The update is larger than the terminal takes.
- `Write`: The terminal can't be written to.
