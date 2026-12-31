# `Client::probe`

```rust
pub fn probe(name: &str) -> (Self, Vec<u8>)
```

Makes a client for a program that can't pass its input to [`Client::feed`](client-feed.md), such as one whose framework reads the terminal and drops what it doesn't recognise. If your program can pass its input on, use [`Client::start`](client-start.md) instead.

This waits for the terminal's answers, for up to a second. Call it before anything else starts reading the terminal's input.

It also starts the session, because it has to read the key that the terminal wants with every message. A session belongs to the screen that it starts on, so if your program uses the alternate screen, switch to it first.

## Parameters

- `name`: Your program's name, as people should hear it.

## Returns

The client, and any other input that arrived while it waited. Someone typed that before your program was ready, so handle it as usual.

## Example

```rust
let (client, typed) = Client::probe("myapp");
handle_keys(&typed);
```

## What's different without input

- [`Client::wanted`](client-wanted.md) is true whenever the terminal supports OSC 508, because the client can't hear whether anything is reading trees.
- Each [`Client::publish`](client-publish.md) that changes something sends the whole tree, not only the changes.
- Nobody can act on your program's elements through the tree, so [`Client::drain_actions`](client-drain_actions.md) is always empty.

## Things to know

- The terminal can still send messages later, so your framework has to ignore escape sequences that it doesn't know. crossterm 0.29 doesn't, and loses key presses after one. With crossterm, use our [patched version](https://github.com/osc508/crossterm/tree/osc508) and [`Client::start`](client-start.md).

## See also

[`Client::start`](client-start.md), [`Client::feed`](client-feed.md), [`Client::publish`](client-publish.md)
