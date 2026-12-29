Looks for the terminal's messages in your program's input. Pass it everything your program reads from the terminal, before you handle the input yourself.

The terminal's messages arrive mixed in with key presses. They tell the client whether OSC 508 is supported, when something wants a tree, and what someone has asked your program to do. Without them, {wanted} never becomes true and no tree is sent.

## Parameters

:::rust go typescript dotnet
- `input`: What your program read. It can be split anywhere, even in the middle of a message.
:::
:::java
- `input`: What your program read, as text or as bytes. It can be split anywhere, even in the middle of a message.
- `offset`: Where in `input` the bytes that your program read start.
- `length`: How many bytes that is.
:::
:::python ruby
- `data`: What your program read. It can be split anywhere, even in the middle of a message.
:::
:::c
- `input`: What your program read. It can be split anywhere, even in the middle of a message.
- `length`: How many bytes that is.
:::

## Returns

:::rust go typescript dotnet java ruby
`true` if the input was nothing but whole messages for the client, so you can skip it. Otherwise `false`, and you handle the input as usual.
:::
:::python
`True` if the input was nothing but whole messages for the client, so you can skip it. Otherwise `False`, and you handle the input as usual.
:::
:::c
An {type.input}:

- `OSC508_INPUT_MESSAGE`: it was nothing but whole messages for the client, so you can skip it.
- `OSC508_INPUT_PARTIAL`: it ends partway through a sequence. If your program reads one byte at a time, keep passing it more until you get one of the others.
- `OSC508_INPUT_OTHER`: there was something else in it, so handle it as usual.
:::

## Example

@example

## Things to know

:::rust
- If this gives your program something to do, the function you gave {set-waker} is called before it returns.
:::
:::go typescript c
- The callbacks in the {type.options} are called before this returns.
:::
:::python ruby
- The callbacks you gave {new} are called before this returns.
:::
:::dotnet
- The callbacks you set on the {type.client} are called before this returns.
- `Console.ReadKey` gives you the terminal's messages one character at a time, starting with Escape. Collect a whole message before you pass it on. Otherwise, your program takes its characters for key presses. The `Read` function in the [button example](/examples/button-changing-label/) does that.
- If your program reads bytes from standard input, pass them on as they are.
:::
:::java
- The callbacks you set on the {type.client} are called before this returns.
- If your program uses Lanterna, Lanterna reads the terminal itself. The [library's README](https://github.com/osc508/java#with-lanterna) explains how to get the terminal's messages from it.
:::
:::ruby
- It takes bytes in any encoding, so pass on what `readpartial` gives you as it is.
- With the tty-reader gem, pass on what `TTY::Reader#read_keypress` returns. It gives you each of the terminal's messages whole.
- RatatuiRuby 1.5.2 reads the terminal itself, and loses key presses after one of the terminal's messages. Don't call {start} in a program that uses its `poll_event`.
:::
- When a message and a key press arrive in the same read, it counts as something to handle. Your own input handling then sees the message too, so it has to ignore escape sequences that it doesn't know.
:::rust
- crossterm drops the terminal's messages before your program sees them. Our [patched version](https://github.com/osc508/crossterm/tree/osc508) passes them on as `Event::Sequence`.
:::
:::go typescript python dotnet java ruby
- Keep calling it while {suspend} or {close} is waiting, because that's how they find out that the terminal has finished.
:::

## See also

{wanted}, {supported}, {new}
