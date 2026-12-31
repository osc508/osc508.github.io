Tells ncurses how to recognize the terminal's messages, so that {curses-key} can read them. It's in `osc508_curses.h`.

ncurses reads the keyboard itself, and doesn't know the terminal's messages. Without this, your program gets them as an Escape key and a lot of letters.

## Example

@example

## Things to know

- Call it once, after `initscr` or `newterm` and before {start}.
- Every window that reads keys needs `keypad(window, TRUE)`. Without it, ncurses doesn't look for any special keys in that window.
- You can turn on `text_actions` in the {type.options} with this, so that people can fill in fields through their screen reader.
- It needs ncurses. Other versions of curses, such as PDCurses, don't have what it's made with.
- To use it, copy `osc508_curses.h` beside `osc508.h`, and include it after ncurses.

## See also

{curses-key}, {start}, {type.options}
