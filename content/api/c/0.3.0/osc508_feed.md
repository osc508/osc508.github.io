# `osc508_feed`

```c
enum osc508_input osc508_feed(struct osc508_client *, const char *input, size_t length);
```

Looks for the terminal's messages in your program's input. Pass it everything your program reads from the terminal, before you handle the input yourself.

The terminal's messages arrive mixed in with key presses. They tell the client whether OSC 508 is supported, when something wants a tree, and what someone has asked your program to do. Without them, [`osc508_wanted`](osc508_wanted.md) never becomes true and no tree is sent.

## Parameters

- `input`: What your program read. It can be split anywhere, even in the middle of a message.
- `length`: How many bytes that is.

## Returns

An [`osc508_input`](osc508_input.md):

- `OSC508_INPUT_MESSAGE`: it was nothing but whole messages for the client, so you can skip it.
- `OSC508_INPUT_PARTIAL`: it ends partway through a sequence. If your program reads one byte at a time, keep passing it more until you get one of the others.
- `OSC508_INPUT_OTHER`: there was something else in it, so handle it as usual.

## Example

```c
char input[256];
ssize_t length = read(STDIN_FILENO, input, sizeof input);

if (length > 0 && osc508_feed(client, input, length) != OSC508_INPUT_MESSAGE)
	handle_keys(input, length);
```

## Things to know

- The callbacks in the [`osc508_options`](osc508_options.md) are called before this returns.
- When a message and a key press arrive in the same read, it counts as something to handle. Your own input handling then sees the message too, so it has to ignore escape sequences that it doesn't know.

## See also

[`osc508_wanted`](osc508_wanted.md), [`osc508_supported`](osc508_supported.md), [`osc508_new`](osc508_new.md)
