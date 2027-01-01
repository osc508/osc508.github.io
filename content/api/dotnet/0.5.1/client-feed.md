# `Client.Feed`

```csharp
public bool Feed(string input)
public bool Feed(ReadOnlySpan<byte> input)
```

Looks for the terminal's messages in your program's input. Pass it everything your program reads from the terminal, before you handle the input yourself.

The terminal's messages arrive mixed in with key presses. They tell the client whether OSC 508 is supported, when something wants a tree, and what someone has asked your program to do. Without them, [`Client.Wanted`](client-wanted.md) never becomes true and no tree is sent.

## Parameters

- `input`: What your program read. It can be split anywhere, even in the middle of a message.

## Returns

`true` if the input was nothing but whole messages for the client, so you can skip it. Otherwise `false`, and you handle the input as usual.

## Example

```csharp
var input = readInput();
if (!client.Feed(input))
    handleKeys(input);
```

## Things to know

- The callbacks you set on the [`Client`](client.md) are called before this returns.
- `Console.ReadKey` gives you the terminal's messages one character at a time, starting with Escape. Collect a whole message before you pass it on. Otherwise, your program takes its characters for key presses. The `Read` function in the [button example](/examples/button-changing-label/) does that.
- If your program reads bytes from standard input, pass them on as they are.
- When a message and a key press arrive in the same read, it counts as something to handle. Your own input handling then sees the message too, so it has to ignore escape sequences that it doesn't know.
- Keep calling it while [`Client.Suspend`](client-suspend.md) or [`Client.Close`](client-close.md) is waiting, because that's how they find out that the terminal has finished.

## See also

[`Client.Wanted`](client-wanted.md), [`Client.Supported`](client-supported.md), [`new Client`](client-new.md)
