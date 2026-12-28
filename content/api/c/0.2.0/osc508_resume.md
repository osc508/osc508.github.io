# `osc508_resume`

```c
void osc508_resume(struct osc508_client *);
```

Starts the session again after [`osc508_suspend`](osc508_suspend.md). Call it once your program has the terminal back and has put it in raw mode.

The terminal has forgotten your program's tree by then. If something still wants one, it asks again through [`osc508_feed`](osc508_feed.md), and the next [`osc508_publish`](osc508_publish.md) sends the whole tree.

## Example

```c
osc508_suspend(client);
open_editor(path);
enable_raw_mode();
osc508_resume(client);
draw();
```

## Things to know

- If the client isn't suspended, it does nothing.

## See also

[`osc508_suspend`](osc508_suspend.md), [`osc508_feed`](osc508_feed.md), [`osc508_publish`](osc508_publish.md)
