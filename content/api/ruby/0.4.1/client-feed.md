# `Client#feed`

```ruby
def feed: (String data) -> bool
```

Looks for the terminal's messages in your program's input. Pass it everything your program reads from the terminal, before you handle the input yourself.

The terminal's messages arrive mixed in with key presses. They tell the client whether OSC 508 is supported, when something wants a tree, and what someone has asked your program to do. Without them, [`Client#wanted?`](client-wanted.md) never becomes true and no tree is sent.

## Parameters

- `data`: What your program read. It can be split anywhere, even in the middle of a message.

## Returns

`true` if the input was nothing but whole messages for the client, so you can skip it. Otherwise `false`, and you handle the input as usual.

## Example

```ruby
data = $stdin.readpartial(4096)
handle_keys(data) unless client.feed(data)
```

## Things to know

- The callbacks you gave [`Client.new`](client-new.md) are called before this returns.
- It takes bytes in any encoding, so pass on what `readpartial` gives you as it is.
- With the tty-reader gem, pass on what `TTY::Reader#read_keypress` returns. It gives you each of the terminal's messages whole.
- RatatuiRuby 1.5.2 reads the terminal itself, and loses key presses after one of the terminal's messages. Don't call [`Client#start`](client-start.md) in a program that uses its `poll_event`.
- When a message and a key press arrive in the same read, it counts as something to handle. Your own input handling then sees the message too, so it has to ignore escape sequences that it doesn't know.
- Keep calling it while [`Client#suspend`](client-suspend.md) or [`Client#close`](client-close.md) is waiting, because that's how they find out that the terminal has finished.

## See also

[`Client#wanted?`](client-wanted.md), [`Client#supported?`](client-supported.md), [`Client.new`](client-new.md)
