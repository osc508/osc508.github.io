# `osc508_new`

```c
struct osc508_client *osc508_new(int in, int out, const struct osc508_options *);
```

Makes a client. It doesn't write anything to the terminal until you call [`osc508_start`](osc508_start.md).

## Parameters

- `in`: The file descriptor to read the terminal from. Only [`osc508_suspend`](osc508_suspend.md) and [`osc508_close`](osc508_close.md) read it. Everything else has to come through [`osc508_feed`](osc508_feed.md).
- `out`: The file descriptor to write to the terminal with.
- `options`: Your program's name, and what to call when the terminal wants something. Only `name` is needed, so set the rest to 0. The options are copied, but what `user` points to isn't. See [`osc508_options`](osc508_options.md).

## Returns

A client, which [`osc508_close`](osc508_close.md) frees. `NULL` if there was no memory for it.

## Example

```c
struct osc508_options options = { 0 };
struct osc508_client *client;

options.name = "myapp";
options.on_demand = on_demand;
options.on_action = on_action;

client = osc508_new(STDIN_FILENO, STDOUT_FILENO, &options);
if (client)
	osc508_start(client);
```

## Things to know

- Callbacks run while [`osc508_feed`](osc508_feed.md) is running. If your program has an event loop, have them add to it instead of drawing right away.
- Without a callback for actions, screen reader users can read your program's interface but can't act on it through the tree.

## See also

[`osc508_start`](osc508_start.md), [`osc508_feed`](osc508_feed.md), [`osc508_publish`](osc508_publish.md), [`osc508_options`](osc508_options.md)
