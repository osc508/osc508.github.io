# `osc508_connect_list`

```c
const char *osc508_connect_list(struct osc508_element *field, const struct osc508_element *list,
				const char *current, int at_item);
```

Connects a text field to the list that it filters, such as a command palette's search field and its results, and says where the focus belongs.

People type in the field while the highlight moves through the list, so a screen reader has to know about both. This makes sure that people hear what they type, which result is current as they type, and the result itself once they go to it with the arrow keys.

Call it for every tree that has the field in it, also while the list isn't showing.

## Parameters

- `field`: The text field. It needs a key.
- `list`: The list, or `NULL` while it isn't showing. It needs a key, and its items have to be in the tree already.
- `current`: The key of the item that Enter would choose, or `NULL`.
- `at_item`: Whether the person went to that item, such as with the arrow keys.

## Returns

The key to use as the tree's focus: the item's if the person went to it, and otherwise the field's.

## Example

```c
/* The list already has its items. */
tree->focus = osc508_connect_list(field, list, selected, pressed_arrow);
```

## Things to know

- Make `at_item` false again as soon as a key edits the text or moves the caret. Screen readers only read out typing while the field has the focus.
- It sets what the field controls and its current item, and whether it's expanded if it's a `combobox`. You don't need to set those yourself.
- If the current item isn't in the list, the focus stays on the field, and no item is current. If you only put the visible items in the tree, make sure that the current one is among them.

## See also

[`osc508_element`](osc508_element.md), [`osc508_tree`](osc508_tree.md), [`osc508_publish`](osc508_publish.md)
