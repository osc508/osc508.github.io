# `osc508_curses_start`

```c
void osc508_curses_start(void);
```

Tells ncurses how to recognize the terminal's messages, so that [`osc508_curses_key`](osc508_curses_key.md) can read them. It's in `osc508_curses.h`.

ncurses reads the keyboard itself, and doesn't know the terminal's messages. Without this, your program gets them as an Escape key and a lot of letters.

## Example

```c
initscr();
raw();
noecho();
keypad(stdscr, TRUE);
osc508_curses_start();

options->text_actions = 1;
client = osc508_new(STDIN_FILENO, STDOUT_FILENO, options);
osc508_start(client);
```

## Things to know

- Call it once, after `initscr` or `newterm` and before [`osc508_start`](osc508_start.md).
- Every window that reads keys needs `keypad(window, TRUE)`. Without it, ncurses doesn't look for any special keys in that window.
- You can turn on `text_actions` in the [`osc508_options`](osc508_options.md) with this, so that people can fill in fields through their screen reader.
- It needs ncurses. Other versions of curses, such as PDCurses, don't have what it's made with.
- To use it, copy `osc508_curses.h` beside `osc508.h`, and include it after ncurses.

## See also

[`osc508_curses_key`](osc508_curses_key.md), [`osc508_start`](osc508_start.md), [`osc508_options`](osc508_options.md)
