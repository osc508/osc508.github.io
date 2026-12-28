# `Client::feed`

```rust
pub fn feed(&self, input: &[u8]) -> bool
```

Takes the program's input, which can be split anywhere, and looks for
the terminal's messages in it. Returns whether the input was nothing but
whole messages of the protocol's, so that a program that passes one
sequence at a time can drop those. Others are safe to skip.
