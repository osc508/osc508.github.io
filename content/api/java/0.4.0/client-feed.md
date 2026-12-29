# `Client.feed`

```java
public boolean feed(String input)
public boolean feed(byte[] input)
public boolean feed(byte[] input, int offset, int length)
```

Looks for the terminal's messages in your program's input. Pass it everything your program reads from the terminal, before you handle the input yourself.

The terminal's messages arrive mixed in with key presses. They tell the client whether OSC 508 is supported, when something wants a tree, and what someone has asked your program to do. Without them, [`Client.wanted`](client-wanted.md) never becomes true and no tree is sent.

## Parameters

- `input`: What your program read, as text or as bytes. It can be split anywhere, even in the middle of a message.
- `offset`: Where in `input` the bytes that your program read start.
- `length`: How many bytes that is.

## Returns

`true` if the input was nothing but whole messages for the client, so you can skip it. Otherwise `false`, and you handle the input as usual.

## Example

```java
String input = readInput.get();
if (!client.feed(input)) handleKeys.accept(input);
```

## Things to know

- The callbacks you set on the [`Client`](client.md) are called before this returns.
- If your program uses Lanterna, Lanterna reads the terminal itself. The [library's README](https://github.com/osc508/java#with-lanterna) explains how to get the terminal's messages from it.
- When a message and a key press arrive in the same read, it counts as something to handle. Your own input handling then sees the message too, so it has to ignore escape sequences that it doesn't know.
- Keep calling it while [`Client.suspend`](client-suspend.md) or [`Client.close`](client-close.md) is waiting, because that's how they find out that the terminal has finished.

## See also

[`Client.wanted`](client-wanted.md), [`Client.supported`](client-supported.md), [`new Client`](client-new.md)
