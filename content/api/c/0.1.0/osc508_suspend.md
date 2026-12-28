# `osc508_suspend`

```c
void osc508_suspend(struct osc508 *);
```

Ends the session before the program hands the terminal to another, such as an
editor, or stops itself (§6.4). It reads and drops input until the terminal
has sent its last messages, or for a second (§6.6), so call it while the
terminal is still in raw mode: before endwin, for example.
