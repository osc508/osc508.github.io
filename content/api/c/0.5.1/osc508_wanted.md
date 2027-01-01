# `osc508_wanted`

```c
int osc508_wanted(const struct osc508_client *);
```

Says whether anything is reading your program's tree now, such as a screen reader. Check it before you build a tree, so that your program does no extra work when nothing is.

It's quick enough to check on every frame. The answer can change while your program runs, for example when someone turns their screen reader on.

## Example

```c
if (osc508_wanted(client)) {
	struct osc508_tree *tree = make_tree();
	osc508_publish(client, tree);
	osc508_tree_free(tree);
}
```

## Things to know

- It's false until the terminal has said that it supports OSC 508, and while the client is suspended.
- It doesn't say that a screen reader is running. Other tools read trees too, such as AI agents and tests.

## See also

[`osc508_publish`](osc508_publish.md), [`osc508_supported`](osc508_supported.md), [`osc508_feed`](osc508_feed.md)
