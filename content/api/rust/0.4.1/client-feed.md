# `Client::feed`

```rust
pub fn feed(&self, input: &[u8]) -> bool
```

Looks for the terminal's messages in your program's input. Pass it everything your program reads from the terminal, before you handle the input yourself.

The terminal's messages arrive mixed in with key presses. They tell the client whether OSC 508 is supported, when something wants a tree, and what someone has asked your program to do. Without them, [`Client::wanted`](client-wanted.md) never becomes true and no tree is sent.

## Parameters

- `input`: What your program read. It can be split anywhere, even in the middle of a message.

## Returns

`true` if the input was nothing but whole messages for the client, so you can skip it. Otherwise `false`, and you handle the input as usual.

## Example

```rust
if !client.feed(input) {
    handle_keys(input);
}
```

## Things to know

- If this gives your program something to do, the function you gave [`Client::set_waker`](client-set_waker.md) is called before it returns.
- When a message and a key press arrive in the same read, it counts as something to handle. Your own input handling then sees the message too, so it has to ignore escape sequences that it doesn't know.
- crossterm drops the terminal's messages before your program sees them. Our [patched version](https://github.com/osc508/crossterm/tree/osc508) passes them on as `Event::Sequence`.

## See also

[`Client::wanted`](client-wanted.md), [`Client::supported`](client-supported.md), [`Client::start`](client-start.md)
