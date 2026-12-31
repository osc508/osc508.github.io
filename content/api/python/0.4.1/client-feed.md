# `Client.feed`

```python
def feed(self, data: str) -> bool
```

Looks for the terminal's messages in your program's input. Pass it everything your program reads from the terminal, before you handle the input yourself.

The terminal's messages arrive mixed in with key presses. They tell the client whether OSC 508 is supported, when something wants a tree, and what someone has asked your program to do. Without them, [`Client.wanted`](client-wanted.md) never becomes true and no tree is sent.

## Parameters

- `data`: What your program read. It can be split anywhere, even in the middle of a message.

## Returns

`True` if the input was nothing but whole messages for the client, so you can skip it. Otherwise `False`, and you handle the input as usual.

## Example

```python
if not client.feed(data):
    handle_keys(data)
```

## Things to know

- The callbacks you gave [`Client()`](client-new.md) are called before this returns.
- When a message and a key press arrive in the same read, it counts as something to handle. Your own input handling then sees the message too, so it has to ignore escape sequences that it doesn't know.
- Keep calling it while [`Client.suspend`](client-suspend.md) or [`Client.close`](client-close.md) is waiting, because that's how they find out that the terminal has finished.

## See also

[`Client.wanted`](client-wanted.md), [`Client.supported`](client-supported.md), [`Client()`](client-new.md)
