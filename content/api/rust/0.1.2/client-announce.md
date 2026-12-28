# `Client::announce`

```rust
pub fn announce(&self, text: &str, priority: Priority) -> Result<(), Error>
```

Asks for something to be said that isn't on screen as an element, such
as "Copied to clipboard" (§4). Where it is on screen, use a
`Status` element. It does nothing if no one wants
trees.

## Errors

If the terminal can't be written to.
