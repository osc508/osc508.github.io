# `osc508_curses_key`

```c
int osc508_curses_key(struct osc508_client *client, WINDOW *window, int key);
```

Reads one of the terminal's messages, if that's what a key from ncurses is the start of. It's in `osc508_curses.h`.

Call it for every key, before you handle the key yourself. It passes the message on to [`osc508_feed`](osc508_feed.md), so you don't need to call that.

## Parameters

- `client`: The client.
- `window`: The window that the key came from. The rest of the message is read from the same one.
- `key`: What `wgetch` returned, or the key code from `wget_wch`.

## Returns

1 if it was a message, so there's no key to handle. Otherwise 0, and you handle the key as usual.

## Example

```c
int key = getch();

if (!osc508_curses_key(client, stdscr, key))
	handle_key(key);
```

## Things to know

- Call [`osc508_curses_start`](osc508_curses_start.md) first, or it never finds a message.
- The callbacks in the [`osc508_options`](osc508_options.md) are called before this returns.
- If the window is resized while a message is being read, `KEY_RESIZE` comes with the next key.

## See also

[`osc508_curses_start`](osc508_curses_start.md), [`osc508_feed`](osc508_feed.md), [`osc508_options`](osc508_options.md)
