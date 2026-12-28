# `osc508_publish`

```c
enum osc508_error osc508_publish(struct osc508_client *, const struct osc508_tree *);
```

Tells the terminal what's on screen, so that a screen reader can describe it. Call it after every frame you draw.

Give it the whole tree each time. The library works out what's different from the last one, and sends only that. If nothing is different, it sends nothing, so there's no harm in calling it for a frame that changed only colours.

## Parameters

- `tree`: Everything on screen now, as a [`osc508_tree`](osc508_tree.md). It isn't kept or changed, so you can build a new one each time.

## Returns

`OSC508_OK` if the tree was sent, or if there was nothing to send. Otherwise, the [`osc508_error`](osc508_error.md) says why it couldn't be sent, and [`osc508_strerror`](osc508_strerror.md) puts that in words.

## Example

```c
draw();

if (osc508_wanted(client)) {
	struct osc508_tree *tree = osc508_tree_new();
	struct osc508_element *list, *item;
	enum osc508_error error;

	list = osc508_add(tree, NULL, OSC508_ROLE_LISTBOX, "files");
	list->label = "Files";
	item = osc508_add(tree, list, OSC508_ROLE_OPTION, "file:main.c");
	item->label = "main.c, modified";
	item->selected = OSC508_TRUE;
	tree->focus = "file:main.c";

	error = osc508_publish(client, tree);
	if (error)
		log_error(osc508_strerror(error));
	osc508_tree_free(tree);
}
```

## When a tree can't be sent

The terminal keeps the last tree that could be sent, so a screen reader goes on describing an older frame. Log the error, because it nearly always means a bug in how the tree is built.

- `OSC508_ERR_NO_ROOT`: the tree has no elements.
- `OSC508_ERR_TOO_DEEP`: elements are nested more than 64 levels deep.
- `OSC508_ERR_TOO_MANY_CHILDREN`: one element has more than 2000 children.
- `OSC508_ERR_TOO_MANY_NODES`: the tree has more elements than the terminal takes. Every terminal takes at least 2000.
- `OSC508_ERR_TOO_LARGE`: the update is larger than the terminal takes. Every terminal takes at least 256 KiB.
- `OSC508_ERR_MEMORY`: there was no memory for the tree or the update.
- `OSC508_ERR_WRITE`: the terminal can't be written to. `errno` says why.

If one of your lists is long enough to reach a limit, include only the items on screen, and use `pos` and `size` to say where they are in the whole list.

## Things to know

- Check [`osc508_wanted`](osc508_wanted.md) first. If nothing is reading trees, you can skip building one.
- Publish once the frame has been written to the terminal, not before, so that the tree describes what's there.
- Keep each element's key the same from one tree to the next. If the keys change, the terminal sees new elements, and a screen reader can lose its place.
- The text in the tree isn't copied, so it has to last until this returns. [`osc508_text`](osc508_text.md) makes text that lasts as long as the tree.
- The tree is still yours afterwards. Free it with [`osc508_tree_free`](osc508_tree_free.md).

## See also

[`osc508_wanted`](osc508_wanted.md), [`osc508_announce`](osc508_announce.md), [`osc508_tree`](osc508_tree.md), [`osc508_element`](osc508_element.md)
