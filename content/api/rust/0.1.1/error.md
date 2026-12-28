# `Error`

```rust
pub enum Error {
    TooDeep,
    TooManyNodes,
    TooManyChildren,
    DuplicateKey,
    TooLarge,
    Json,
    Write,
}
```

Why a tree can't be sent. All but `Error::Write` are bugs in the program:
the terminal would turn the tree down too.

## Values

- `TooDeep`: It's nested too deeply.
- `TooManyNodes`: It has more nodes than the terminal takes.
- `TooManyChildren`: An element has too many children.
- `DuplicateKey`: Two elements have the same key.
- `TooLarge`: The update is larger than the terminal takes.
- `Json`: It can't be written as JSON.
- `Write`: The terminal can't be written to.
