# `osc508_options`

```c
struct osc508_options {
	const char *name;
	void *user;
	void (*on_demand)(void *user);
	void (*on_action)(void *user, const struct osc508_action *);
	int text_actions;
};
```

What a client needs to know about your program, and what to call when the terminal wants something. Only the name is needed. Pass it to [`osc508_new`](osc508_new.md).

## Fields

### `name`

```c
const char *name;
```

The program's display name.

### `user`

```c
void *user;
```

Passed to the callbacks.

### `on_demand`

```c
void (*on_demand)(void *user);
```

Called from [`osc508_feed`](osc508_feed.md) when the terminal starts wanting trees, or needs
a whole one again. Publish the tree of what's on screen.

### `on_action`

```c
void (*on_action)(void *user, const struct osc508_action *);
```

Called from [`osc508_feed`](osc508_feed.md) when a consumer acts on an element. What the
action points to lasts until the callback returns. If it's NULL, the
terminal isn't told that actions are welcome.

### `text_actions`

```c
int text_actions;
```

Set if OSC sequences in the program's input reach [`osc508_feed`](osc508_feed.md), and its own
input parser doesn't take them for typing. If not, text actions aren't
asked for (§9.3).
