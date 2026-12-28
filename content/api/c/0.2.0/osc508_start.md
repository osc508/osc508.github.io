# `osc508_start`

```c
void osc508_start(struct osc508_client *);
```

Asks the terminal whether it supports OSC 508. It doesn't wait for the answer, which arrives through [`osc508_feed`](osc508_feed.md).

If the answer is yes, the session starts by itself, and [`osc508_wanted`](osc508_wanted.md) becomes true once something wants to read your program's tree. If it's no, the client stays quiet.

Call it once the terminal is in raw mode. Otherwise the answer can show up on the screen as if someone had typed it.

## Example

```c
enable_raw_mode();
osc508_start(client);
```

## Things to know

- Only the first call does anything.

## See also

[`osc508_new`](osc508_new.md), [`osc508_feed`](osc508_feed.md), [`osc508_supported`](osc508_supported.md), [`osc508_close`](osc508_close.md)
