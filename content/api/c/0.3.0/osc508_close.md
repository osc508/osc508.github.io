# `osc508_close`

```c
void osc508_close(struct osc508_client *);
```

Ends the session and frees the client. Call it before your program exits, while the terminal is still in raw mode.

The terminal stops showing your program's tree. Without this, its last messages could end up in the shell as if someone had typed them.


## Returns

Nothing. By the time it returns, the terminal has sent its last messages, or a second has passed.

## Example

```c
osc508_close(client);
disable_raw_mode();
```

## Things to know

- It reads the terminal itself while it waits, and drops what it reads, so make sure that nothing else is reading the terminal's input at the time.
- In an ncurses program, call it before `endwin`.
- Passing `NULL` does nothing. Don't use the client afterwards.
- If your program is only making way for another one, call [`osc508_suspend`](osc508_suspend.md) instead.

## See also

[`osc508_suspend`](osc508_suspend.md), [`osc508_feed`](osc508_feed.md), [`osc508_start`](osc508_start.md)
