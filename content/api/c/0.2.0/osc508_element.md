# `osc508_element`

```c
struct osc508_element {
	enum osc508_role role;
	const char *label;
	const char *value;
	const char *description;
	const char *placeholder;
	const char *lang;
	unsigned actions;
	const struct osc508_custom_action *custom_actions;
	size_t custom_action_count;
	enum osc508_state selected, checked, expanded, pressed;
	unsigned busy : 1;
	unsigned disabled : 1;
	unsigned required : 1;
	unsigned invalid : 1;
	unsigned secret : 1;
	unsigned multiline : 1;
	unsigned multiselectable : 1;
	unsigned readonly : 1;
	long pos, size;
	long level;
	long rows, cols;
	enum osc508_live live;
	const char *labelled_by[4];
	const char *described_by[4];
	const char *controls[4];
	const char *active_descendant;
	unsigned has;
	double num, min, max, step;
	long row, col;
	long anchor, caret;
	int bounds[4];
};
```

One thing on screen, such as a button or an item in a list, and what's inside it. It says what the thing is, what it's called, and what state it's in, which is what a screen reader tells people about it.

Make one with [`osc508_add`](osc508_add.md), then fill in what applies. Every field is described below. Whatever you don't set is left out, and most elements need only a key, a role and a label.

## Example

A file in a list of 5,000, with only some of them on screen. Users can open it, or move to it, with their screen reader.

```c
struct osc508_element *file = osc508_add(tree, list, OSC508_ROLE_OPTION, "file:main.c");

file->label = "main.c, modified";
file->selected = OSC508_TRUE;
file->pos = 212;
file->size = 5000;
file->actions = OSC508_ACTION_FOCUS | OSC508_ACTION_CLICK;
osc508_set_bounds(file, 0, 4, 80, 1);
```

## Things to know

- Describe what's on screen, and leave out decoration such as borders, padding and spinners.
- Everything that people can use needs a name.
- Escape sequences don't belong in text. Control characters become spaces, except for line breaks and tabs in a value that can have several lines.
- Text over 1 KiB is cut short, and so is a value over 16 KiB.
- Text has to be UTF-8. It isn't copied, so it has to last as long as the tree. [`osc508_text`](osc508_text.md) makes text that does.

## Fields

### `role`

```c
enum osc508_role role;
```

What kind of thing it is, such as a button, a checkbox or an item in a list. Screen readers say it after the name, and use it to decide how people can move through it and work with it. See [`osc508_role`](osc508_role.md).

An element without one is a `generic`, which screen readers don't mention.

### `label`

```c
const char *label;
```

The element's name, which is the first thing people hear about it. Use the words that are on screen, such as "Save" or "notes.txt, modified". Everything that people can use needs one, or a `labelled_by` that points to one.

Leave out what the other fields say. With "Save button", people hear "button" twice.

### `value`

```c
const char *value;
```

What the element holds: the text that's in a text field, or the text of a document. For a number, such as a slider's, use `num` instead.

An empty value is left out, except for elements that people type in: a `textbox`, a `searchbox`, anything with a caret, and anything that accepts `OSC508_ACTION_SET_VALUE` and has no number. A `combobox` that people type in needs a caret or `OSC508_ACTION_SET_VALUE`, or it's taken for a menu that they can't type in.

### `description`

```c
const char *description;
```

More about the element than its name, such as a hint or a keyboard shortcut. A list's filter or mode goes here too, rather than in `label`, because a label that changes can sound like a different element.

### `placeholder`

```c
const char *placeholder;
```

The hint that a text field shows while it's empty, such as "Search files". It doesn't replace a label.

### `lang`

```c
const char *lang;
```

The language of the element's text, as a tag such as `en` or `pt-BR`, so that it can be read out in the right voice. You only need it where the language is different from the parent element's.

### `actions`

```c
unsigned actions;
```

What people can do to the element through their screen reader or another tool, such as click it or expand it. The terminal offers only what's listed here, so list only what your program handles. See [`osc508_actions`](osc508_actions.md).

Combine them with `|`, as in `OSC508_ACTION_CLICK | OSC508_ACTION_FOCUS`. Actions of your own go in `custom_actions`, and `OSC508_ACTION_CUSTOM` is ignored here.

`OSC508_ACTION_SET_VALUE` and `OSC508_ACTION_SET_SELECTION` work only if you turn on `text_actions` in the [`osc508_options`](osc508_options.md).

### `custom_actions`

```c
const struct osc508_custom_action *custom_actions;
```

Actions that only your program has, such as "Stage file". Assistive technology can list them for people to choose from. At most 16 are sent for one element. See [`osc508_custom_action`](osc508_custom_action.md).

This points to an array, which isn't copied, so it has to last as long as the tree. Say how many there are in `custom_action_count`.

### `custom_action_count`

```c
size_t custom_action_count;
```

How many actions there are in `custom_actions`.

### `selected`

```c
enum osc508_state selected;
```

Whether it's selected, in a list, a grid, a tree or a set of tabs.

For something that can be selected but isn't, use `OSC508_FALSE`. `OSC508_UNSET` means that it can't be selected at all. [`OSC508_BOOL`](osc508_bool.md) makes either from a condition.

### `checked`

```c
enum osc508_state checked;
```

Whether a checkbox, a switch, a radio button or a menu item is checked. It can also be mixed, for a checkbox that stands for several things when only some of them are checked.

`OSC508_UNSET` means that it can't be checked at all. This is the only field that takes `OSC508_MIXED`.

### `expanded`

```c
enum osc508_state expanded;
```

Whether it's open, for something that opens and closes, such as a folder in a tree or the list under a search field.

`OSC508_UNSET` means that it doesn't open or close.

### `pressed`

```c
enum osc508_state pressed;
```

Whether a toggle button is on, such as one for bold text.

`OSC508_UNSET` means that it's an ordinary button.

### `busy`

```c
unsigned busy : 1;
```

Whether what's in it is still loading or changing, such as search results that are still arriving.

### `disabled`

```c
unsigned disabled : 1;
```

Whether it's there but can't be used right now, such as a "Save" button when there's nothing to save.

### `required`

```c
unsigned required : 1;
```

Whether a form field has to be filled in.

### `invalid`

```c
unsigned invalid : 1;
```

Whether what's in a form field is wrong, such as a date that doesn't exist. Say what's wrong with it in `description`, or point to the message with `described_by`.

### `secret`

```c
unsigned secret : 1;
```

Whether it holds a secret, such as a password. Its value and caret are never sent, even if you fill them in, and neither is how long the value is.

The protocol and the other libraries call this `protected`, which is a keyword in C++.

### `multiline`

```c
unsigned multiline : 1;
```

Whether a text field can hold more than one line. If not, line breaks and tabs in its value become spaces. A `document`, a `code` and a `log` can always have several lines.

### `multiselectable`

```c
unsigned multiselectable : 1;
```

Whether people can select more than one thing in this list, grid or tree.

### `readonly`

```c
unsigned readonly : 1;
```

Whether people can read the value but not change it.

### `pos`

```c
long pos;
```

Its place in its list, counted from 1. Together with `size`, it lets a screen reader say "3 of 50".

You need both when only part of a list is in the tree, because the terminal can't count what isn't there.

### `size`

```c
long size;
```

How many things are in the list, including the ones that aren't in the tree. For a list of 50,000 with 20 on screen, put those 20 in the tree and give each of them a size of 50,000.

This goes on the items, beside `pos`, not on the list.

### `level`

```c
long level;
```

How deep it is, counted from 1: a heading's level, or how far into a tree an item is.

### `rows`

```c
long rows;
```

How many rows a table or a grid has, including the ones that aren't in the tree.

### `cols`

```c
long cols;
```

How many columns a table or a grid has, including the ones that aren't in the tree.

### `live`

```c
enum osc508_live live;
```

Whether a change to the element is read out when people are somewhere else in the program. Use it for short text that changes now and then, such as "12 results", and not for anything large or fast. See [`osc508_live`](osc508_live.md).

A `status` is already polite and an `alert` is already assertive, so they don't need it.

### `labelled_by`

```c
const char *labelled_by[4];
```

The keys of the elements that name this one, for when its name is already somewhere else on screen.

There can be up to four. Leave the rest `NULL`.

### `described_by`

```c
const char *described_by[4];
```

The keys of the elements that say more about this one, such as the message that explains what's wrong with a field.

There can be up to four. Leave the rest `NULL`.

### `controls`

```c
const char *controls[4];
```

The keys of the elements that this one changes, such as the list that a search field filters.

There can be up to four. Leave the rest `NULL`.

### `active_descendant`

```c
const char *active_descendant;
```

The key of the current item, while the focus stays on this element. Use it for a search field with a list of results: the focus stays on the field as people type, and this says which result Enter would choose.

It counts only on the element that has the focus. Leave it out when there's no current item, for example because nothing matches.

### `has`

```c
unsigned has;
```

Which of the fields below have been set. The functions that set them keep track of it, so leave it alone.

### `num`

```c
double num;
```

The value of something that's a number, such as a slider, a progress bar or a spin button.

Set it with [`osc508_set_number`](osc508_set_number.md), because 0 is a number like any other. Filling it in yourself has no effect. `NAN` leaves it out, for progress that can't be measured.

### `min`

```c
double min;
```

The lowest that `num` can be.

Set it with [`osc508_set_number`](osc508_set_number.md).

### `max`

```c
double max;
```

The highest that `num` can be.

Set it with [`osc508_set_number`](osc508_set_number.md).

### `step`

```c
double step;
```

How much `num` changes each time someone steps it up or down.

Set it with [`osc508_set_step`](osc508_set_step.md).

### `row`

```c
long row;
```

The row that a cell is in, counted from 0. `pos` and `level` are counted from 1 instead.

Set it with [`osc508_set_cell`](osc508_set_cell.md), because 0 is the first row.

### `col`

```c
long col;
```

The column that a cell is in, counted from 0.

Set it with [`osc508_set_cell`](osc508_set_cell.md), because 0 is the first column.

### `anchor`

```c
long anchor;
```

Where the selection starts in `value`, counted in characters (Unicode code points) from 0, not in bytes. It's the same as `caret` when nothing is selected.

Set it with [`osc508_set_selection`](osc508_set_selection.md).

### `caret`

```c
long caret;
```

Where the caret is in `value`, counted in characters (Unicode code points) from 0, not in bytes. Screen readers use it to follow along as people type and move the caret.

Set it with [`osc508_set_selection`](osc508_set_selection.md).

### `bounds`

```c
int bounds[4];
```

Where the element is on screen. The terminal can use it to show what a screen reader is reading, and magnifiers can follow it.

Give it to the element that has the focus, and to everything that people can act on or type in. If you know only which row something is on, give the whole row.

The four numbers are the column, the row, the width and the height. Set them with [`osc508_set_bounds`](osc508_set_bounds.md).
