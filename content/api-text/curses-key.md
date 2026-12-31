Reads one of the terminal's messages, if that's what a key from ncurses is the start of. It's in `osc508_curses.h`.

Call it for every key, before you handle the key yourself. It passes the message on to {feed}, so you don't need to call that.

## Parameters

- `client`: The client.
- `window`: The window that the key came from. The rest of the message is read from the same one.
- `key`: What `wgetch` returned, or the key code from `wget_wch`.

## Returns

1 if it was a message, so there's no key to handle. Otherwise 0, and you handle the key as usual.

## Example

@example

## Things to know

- Call {curses-start} first, or it never finds a message.
- The callbacks in the {type.options} are called before this returns.
- If the window is resized while a message is being read, `KEY_RESIZE` comes with the next key.

## See also

{curses-start}, {feed}, {type.options}
