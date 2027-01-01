# `Element`

```python
@dataclass
class Element:
    role: Role
    key: Optional[str] = None
    label: Optional[str] = None
    value: Optional[str] = None
    description: Optional[str] = None
    placeholder: Optional[str] = None
    lang: Optional[str] = None
    actions: Sequence[ActionName] = ()
    custom_actions: Sequence[CustomAction] = ()
    selected: Optional[bool] = None
    checked: Union[bool, Literal["mixed"], None] = None
    expanded: Optional[bool] = None
    pressed: Optional[bool] = None
    has_popup: Optional[Popup] = None
    orientation: Optional[Orientation] = None
    busy: bool = False
    disabled: bool = False
    required: bool = False
    invalid: bool = False
    secret: bool = False
    multiline: bool = False
    multiselectable: bool = False
    readonly: bool = False
    num: Optional[float] = None
    min: Optional[float] = None
    max: Optional[float] = None
    step: Optional[float] = None
    pos: Optional[int] = None
    size: Optional[int] = None
    level: Optional[int] = None
    rows: Optional[int] = None
    cols: Optional[int] = None
    row: Optional[int] = None
    col: Optional[int] = None
    live: Optional[Live] = None
    selection: Optional[Selection] = None
    bounds: Optional[Bounds] = None
    labelled_by: Sequence[str] = ()
    described_by: Sequence[str] = ()
    controls: Sequence[str] = ()
    active_descendant: Optional[str] = None
    children: Sequence[Element] = ()
```

One thing on screen, such as a button or an item in a list, and what's inside it. It says what the thing is, what it's called, and what state it's in, which is what a screen reader tells people about it.

Every field is described below. Fill in the ones that apply and leave out the rest. Most elements need only a key, a role and a label.

## Example

A file in a list of 5,000, with only some of them on screen. Users can open it, or move to it, with their screen reader.

```python
file = Element(
    "option",
    key="file:main.py",
    label="main.py, modified",
    selected=True,
    pos=212,
    size=5000,
    actions=["focus", "click"],
    bounds=Bounds(col=0, row=4, cols=80, rows=1),
)
```

## Things to know

- Describe what's on screen, and leave out decoration such as borders, padding and spinners.
- Everything that people can use needs a name.
- Escape sequences don't belong in text. Control characters become spaces, except for line breaks and tabs in a value that can have several lines.
- Text over 1 KiB is cut short, and so is a value over 16 KiB.

## Fields

### `role`

```python
role: Role
```

What kind of thing it is, such as a button, a checkbox or an item in a list. Screen readers say it after the name, and use it to decide how people can move through it and work with it. See [`Role`](role.md).

### `key`

```python
key: Optional[str] = None
```

A name for the element that people never see or hear. Give it the same key in every tree, so the terminal knows it's the same element. If the key changes, a screen reader can lose its place.

Use something that belongs to the thing itself, such as a file's path, rather than its row on screen. Each key can be in the tree only once. An element without a key, or with one that's already taken, is known by its place in the tree instead.

Focus, actions and relationships between elements all use keys.

### `label`

```python
label: Optional[str] = None
```

The element's name, which is the first thing people hear about it. Use the words that are on screen, such as "Save" or "notes.txt, modified". Everything that people can use needs one, or a `labelled_by` that points to one.

Leave out what the other fields say. With "Save button", people hear "button" twice.

### `value`

```python
value: Optional[str] = None
```

What the element holds: the text that's in a text field, or the text of a document.

For a number, such as a slider's, use `num` instead.

Give a text field a value even when it's empty. That's how the terminal can tell an empty field from an element that has no value. It matters most for a `combobox`, because one with no value and no `selection` is taken for a menu that people can't type in.

### `description`

```python
description: Optional[str] = None
```

More about the element than its name, such as a hint or a keyboard shortcut. A list's filter or mode goes here too, rather than in `label`, because a label that changes can sound like a different element.

### `placeholder`

```python
placeholder: Optional[str] = None
```

The hint that a text field shows while it's empty, such as "Search files". It doesn't replace a label.

### `lang`

```python
lang: Optional[str] = None
```

The language of the element's text, as a tag such as `en` or `pt-BR`, so that it can be read out in the right voice. You only need it where the language is different from the parent element's.

### `actions`

```python
actions: Sequence[ActionName] = ()
```

What people can do to the element through their screen reader or another tool, such as click it or expand it. The terminal offers only what's listed here, so list only what your program handles. See [`ActionName`](actionname.md).

Actions of your own go in `custom_actions`. `custom` is ignored here.

`set_value` and `set_selection` work only if you turn on `text_actions` in [`Client()`](client-new.md).

### `custom_actions`

```python
custom_actions: Sequence[CustomAction] = ()
```

Actions that only your program has, such as "Stage file". Assistive technology can list them for people to choose from. At most 16 are sent for one element. See [`CustomAction`](customaction.md).

### `selected`

```python
selected: Optional[bool] = None
```

Whether it's selected, in a list, a grid, a tree or a set of tabs.

For something that can be selected but isn't, say so with a false value. `None` means that it can't be selected at all.

### `checked`

```python
checked: Union[bool, Literal["mixed"], None] = None
```

Whether a checkbox, a switch, a radio button or a menu item is checked. It can also be mixed, for a checkbox that stands for several things when only some of them are checked.

`None` means that it can't be checked at all.

### `expanded`

```python
expanded: Optional[bool] = None
```

Whether it's open, for something that opens and closes, such as a folder in a tree or the list under a search field.

`None` means that it doesn't open or close.

### `pressed`

```python
pressed: Optional[bool] = None
```

Whether a toggle button is on, such as one for bold text.

`None` means that it's an ordinary button.

### `has_popup`

```python
has_popup: Optional[Popup] = None
```

What it opens, for a button, a menu item or a text field that opens something: a menu, a listbox, a tree, a grid or a dialog. Screen readers say it after the name, so that people know what to expect. See [`Popup`](popup.md).

Put it on the element that opens it, not on the menu itself. If that's something that closes again, say whether it's open in `expanded`.

`None` means that it doesn't open anything.

It's newer than draft 0.3.26 of the spec, so terminals that follow that one ignore it.

### `orientation`

```python
orientation: Optional[Orientation] = None
```

Which way it runs, if that isn't the usual way for its role, such as a slider that goes up and down. It tells people which arrow keys to press. See [`Orientation`](orientation.md).

- A `slider`, `tablist`, `toolbar`, `menubar` and `separator` are usually horizontal.
- A `scrollbar`, `listbox`, `menu` and `tree` are usually vertical.
- A `radiogroup` has no usual way.

Terminals ignore it on other roles. All four arrow keys should work on a slider, whichever way it runs, with the up and right arrows increasing the value.

`None` means that it runs the usual way.

It's new in draft 0.3.28 of the spec, so terminals that follow an earlier one ignore it.

### `busy`

```python
busy: bool = False
```

Whether what's in it is still loading or changing, such as search results that are still arriving.

### `disabled`

```python
disabled: bool = False
```

Whether it's there but can't be used right now, such as a "Save" button when there's nothing to save.

### `required`

```python
required: bool = False
```

Whether a form field has to be filled in.

### `invalid`

```python
invalid: bool = False
```

Whether what's in a form field is wrong, such as a date that doesn't exist. Say what's wrong with it in `description`, or point to the message with `described_by`.

### `secret`

```python
secret: bool = False
```

Whether it holds a secret, such as a password. Its value and caret are never sent, even if you fill them in, and neither is how long the value is.

### `multiline`

```python
multiline: bool = False
```

Whether a text field can hold more than one line. If not, line breaks and tabs in its value become spaces. A `document`, a `code` and a `log` can always have several lines.

### `multiselectable`

```python
multiselectable: bool = False
```

Whether people can select more than one thing in this list, grid or tree.

### `readonly`

```python
readonly: bool = False
```

Whether people can read the value but not change it.

### `num`

```python
num: Optional[float] = None
```

The value of something that's a number, such as a slider, a progress bar or a spin button.

`None` leaves it out, for progress that can't be measured.

### `min`

```python
min: Optional[float] = None
```

The lowest that `num` can be.

### `max`

```python
max: Optional[float] = None
```

The highest that `num` can be.

### `step`

```python
step: Optional[float] = None
```

How much `num` changes each time someone steps it up or down.

### `pos`

```python
pos: Optional[int] = None
```

Its place in its list, counted from 1. Together with `size`, it lets a screen reader say "3 of 50".

You need both when only part of a list is in the tree, because the terminal can't count what isn't there.

### `size`

```python
size: Optional[int] = None
```

How many things are in the list, including the ones that aren't in the tree. For a list of 50,000 with 20 on screen, put those 20 in the tree and give each of them a size of 50,000.

This goes on the items, beside `pos`, not on the list.

### `level`

```python
level: Optional[int] = None
```

How deep it is, counted from 1: a heading's level, or how far into a tree an item is.

### `rows`

```python
rows: Optional[int] = None
```

How many rows a table or a grid has, including the ones that aren't in the tree.

### `cols`

```python
cols: Optional[int] = None
```

How many columns a table or a grid has, including the ones that aren't in the tree.

### `row`

```python
row: Optional[int] = None
```

The row that a cell is in, counted from 0. `pos` and `level` are counted from 1 instead.

### `col`

```python
col: Optional[int] = None
```

The column that a cell is in, counted from 0.

### `live`

```python
live: Optional[Live] = None
```

Whether a change to the element is read out when people are somewhere else in the program. Use it for short text that changes now and then, such as "12 results", and not for anything large or fast. See [`Live`](live.md).

A `status` is already polite and an `alert` is already assertive, so they don't need it.

### `selection`

```python
selection: Optional[Selection] = None
```

Where the caret is in `value`, or what's selected there. Screen readers use it to follow along as people type and move the caret. See [`Selection`](selection.md).

### `bounds`

```python
bounds: Optional[Bounds] = None
```

Where the element is on screen. The terminal can use it to show what a screen reader is reading, and magnifiers can follow it.

Give it to the element that has the focus, and to everything that people can act on or type in. If you know only which row something is on, give the whole row.

See [`Bounds`](bounds.md).

### `labelled_by`

```python
labelled_by: Sequence[str] = ()
```

The keys of the elements that name this one, for when its name is already somewhere else on screen.

### `described_by`

```python
described_by: Sequence[str] = ()
```

The keys of the elements that say more about this one, such as the message that explains what's wrong with a field.

### `controls`

```python
controls: Sequence[str] = ()
```

The keys of the elements that this one changes, such as the list that a search field filters.

### `active_descendant`

```python
active_descendant: Optional[str] = None
```

The key of the current item, while the focus stays on this element. Use it for a search field with a list of results: the focus stays on the field as people type, and this says which result Enter would choose.

It counts only on the element that has the focus. Leave it out when there's no current item, for example because nothing matches.

### `children`

```python
children: Sequence[Element] = ()
```

What's inside the element, in the order that people should read it. One element can hold up to 2000, and elements can be up to 64 levels deep.
