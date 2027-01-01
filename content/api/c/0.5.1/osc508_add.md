# `osc508_add`

```c
struct osc508_element *osc508_add(struct osc508_tree *, struct osc508_element *parent,
				  enum osc508_role, const char *key);
```

Adds an element to the end of a parent. The first one is the root, and has no
parent.

The key names the element, and has to be the same from one tree to the next
for the terminal to see it as the same element. Use something that belongs to
the thing shown, such as a file's path, rather than its row. Keys are unique
in the whole tree. An element without one is named after its parent and place
in it, and so is one whose key is already taken. The key is copied.

Items in a list need a key. Without one, an item that scrolls into another's
place looks like the same item with a new label (§7.2).

This never returns NULL. If there's no memory, publishing the tree says so.
