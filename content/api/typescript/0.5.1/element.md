# `Element`

```typescript
interface Element {
    key?: string
  role: Role
  label?: string
  value?: string
  description?: string
  placeholder?: string
  lang?: string
    actions?: readonly Exclude<ActionName, "custom">[]
  customActions?: readonly CustomAction[]
    onAction?: (action: Action) => void
    selected?: boolean
    checked?: boolean | "mixed"
  expanded?: boolean
  pressed?: boolean
    hasPopup?: Popup
    orientation?: Orientation
  busy?: boolean
    disabled?: boolean
    required?: boolean
  invalid?: boolean
    secret?: boolean
    protected?: never
  multiline?: boolean
  multiselectable?: boolean
  readonly?: boolean
  num?: number
  min?: number
  max?: number
  step?: number
    pos?: number
  size?: number
  level?: number
  rows?: number
  cols?: number
    row?: number
  col?: number
  live?: Live
  selection?: Selection
  bounds?: Bounds
    labelledBy?: readonly string[]
  describedBy?: readonly string[]
  controls?: readonly string[]
  activeDescendant?: string
  children?: readonly Element[]
}
```

One thing on screen, such as a button or an item in a list, and what's inside it. It says what the thing is, what it's called, and what state it's in, which is what a screen reader tells people about it.

Every field is described below. Fill in the ones that apply and leave out the rest. Most elements need only a key, a role and a label.

## Example

A file in a list of 5,000, with only some of them on screen. Users can open it, or move to it, with their screen reader.

```typescript
const file: Element = {
  key: "file:main.ts",
  role: "option",
  label: "main.ts, modified",
  selected: true,
  pos: 212,
  size: 5000,
  actions: ["focus", "click"],
  bounds: { col: 0, row: 4, cols: 80, rows: 1 },
}
```

## Things to know

- Describe what's on screen, and leave out decoration such as borders, padding and spinners.
- Everything that people can use needs a name.
- Escape sequences don't belong in text. Control characters become spaces, except for line breaks and tabs in a value that can have several lines.
- Text over 1 KiB is cut short, and so is a value over 16 KiB.

## Fields

### `key`

```typescript
key?: string
```

A name for the element that people never see or hear. Give it the same key in every tree, so the terminal knows it's the same element. If the key changes, a screen reader can lose its place.

Use something that belongs to the thing itself, such as a file's path, rather than its row on screen. Each key can be in the tree only once. An element without a key, or with one that's already taken, is known by its place in the tree instead.

Focus, actions and relationships between elements all use keys.

### `role`

```typescript
role: Role
```

What kind of thing it is, such as a button, a checkbox or an item in a list. Screen readers say it after the name, and use it to decide how people can move through it and work with it. See [`Role`](role.md).

### `label`

```typescript
label?: string
```

The element's name, which is the first thing people hear about it. Use the words that are on screen, such as "Save" or "notes.txt, modified". Everything that people can use needs one, or a `labelledBy` that points to one.

Leave out what the other fields say. With "Save button", people hear "button" twice.

### `value`

```typescript
value?: string
```

What the element holds: the text that's in a text field, or the text of a document.

For a number, such as a slider's, use `num` instead.

Give a text field a value even when it's empty. That's how the terminal can tell an empty field from an element that has no value. It matters most for a `combobox`, because one with no value and no `selection` is taken for a menu that people can't type in.

### `description`

```typescript
description?: string
```

More about the element than its name, such as a hint or a keyboard shortcut. A list's filter or mode goes here too, rather than in `label`, because a label that changes can sound like a different element.

### `placeholder`

```typescript
placeholder?: string
```

The hint that a text field shows while it's empty, such as "Search files". It doesn't replace a label.

### `lang`

```typescript
lang?: string
```

The language of the element's text, as a tag such as `en` or `pt-BR`, so that it can be read out in the right voice. You only need it where the language is different from the parent element's.

### `actions`

```typescript
actions?: readonly Exclude<ActionName, "custom">[]
```

What people can do to the element through their screen reader or another tool, such as click it or expand it. The terminal offers only what's listed here, so list only what your program handles. See [`ActionName`](actionname.md).

Actions of your own go in `customActions`.

`set_value` and `set_selection` work only if you turn on `textActions` in the [`Options`](options.md).

### `customActions`

```typescript
customActions?: readonly CustomAction[]
```

Actions that only your program has, such as "Stage file". Assistive technology can list them for people to choose from. At most 16 are sent for one element. See [`CustomAction`](customaction.md).

### `onAction`

```typescript
onAction?: (action: Action) => void
```

What happens when someone acts on the element. [`Client.handle`](client-handle.md) runs it, from the `onAction` in the [`Options`](options.md). It's called with the [`Action`](action.md), so one function can handle several.

It isn't sent to the terminal. Which actions there are still goes in `actions`.

### `selected`

```typescript
selected?: boolean
```

Whether it's selected, in a list, a grid, a tree or a set of tabs.

For something that can be selected but isn't, use `false`. Leaving it out means that it can't be selected at all.

### `checked`

```typescript
checked?: boolean | "mixed"
```

Whether a checkbox, a switch, a radio button or a menu item is checked. It can also be mixed, for a checkbox that stands for several things when only some of them are checked.

Leaving it out means that it can't be checked at all.

### `expanded`

```typescript
expanded?: boolean
```

Whether it's open, for something that opens and closes, such as a folder in a tree or the list under a search field.

Leaving it out means that it doesn't open or close.

### `pressed`

```typescript
pressed?: boolean
```

Whether a toggle button is on, such as one for bold text.

Leaving it out means that it's an ordinary button.

### `hasPopup`

```typescript
hasPopup?: Popup
```

What it opens, for a button, a menu item or a text field that opens something: a menu, a listbox, a tree, a grid or a dialog. Screen readers say it after the name, so that people know what to expect. See [`Popup`](popup.md).

Put it on the element that opens it, not on the menu itself. If that's something that closes again, say whether it's open in `expanded`.

Leaving it out means that it doesn't open anything.

It's newer than draft 0.3.26 of the spec, so terminals that follow that one ignore it.

### `orientation`

```typescript
orientation?: Orientation
```

Which way it runs, if that isn't the usual way for its role, such as a slider that goes up and down. It tells people which arrow keys to press. See [`Orientation`](orientation.md).

- A `slider`, `tablist`, `toolbar`, `menubar` and `separator` are usually horizontal.
- A `scrollbar`, `listbox`, `menu` and `tree` are usually vertical.
- A `radiogroup` has no usual way.

Terminals ignore it on other roles. All four arrow keys should work on a slider, whichever way it runs, with the up and right arrows increasing the value.

Leaving it out means that it runs the usual way.

It's new in draft 0.3.28 of the spec, so terminals that follow an earlier one ignore it.

### `busy`

```typescript
busy?: boolean
```

Whether what's in it is still loading or changing, such as search results that are still arriving.

### `disabled`

```typescript
disabled?: boolean
```

Whether it's there but can't be used right now, such as a "Save" button when there's nothing to save.

### `required`

```typescript
required?: boolean
```

Whether a form field has to be filled in.

### `invalid`

```typescript
invalid?: boolean
```

Whether what's in a form field is wrong, such as a date that doesn't exist. Say what's wrong with it in `description`, or point to the message with `describedBy`.

### `secret`

```typescript
secret?: boolean
```

Whether it holds a secret, such as a password. Its value and caret are never sent, even if you fill them in, and neither is how long the value is.

### `protected`

```typescript
protected?: never
```

The old name of `secret`. It's an error, so that a password marked with it isn't sent as ordinary text.

### `multiline`

```typescript
multiline?: boolean
```

Whether a text field can hold more than one line. If not, line breaks and tabs in its value become spaces. A `document`, a `code` and a `log` can always have several lines.

### `multiselectable`

```typescript
multiselectable?: boolean
```

Whether people can select more than one thing in this list, grid or tree.

### `readonly`

```typescript
readonly?: boolean
```

Whether people can read the value but not change it.

### `num`

```typescript
num?: number
```

The value of something that's a number, such as a slider, a progress bar or a spin button.

Leave it out for progress that can't be measured.

### `min`

```typescript
min?: number
```

The lowest that `num` can be.

### `max`

```typescript
max?: number
```

The highest that `num` can be.

### `step`

```typescript
step?: number
```

How much `num` changes each time someone steps it up or down.

### `pos`

```typescript
pos?: number
```

Its place in its list, counted from 1. Together with `size`, it lets a screen reader say "3 of 50".

You need both when only part of a list is in the tree, because the terminal can't count what isn't there.

### `size`

```typescript
size?: number
```

How many things are in the list, including the ones that aren't in the tree. For a list of 50,000 with 20 on screen, put those 20 in the tree and give each of them a size of 50,000.

This goes on the items, beside `pos`, not on the list.

### `level`

```typescript
level?: number
```

How deep it is, counted from 1: a heading's level, or how far into a tree an item is.

### `rows`

```typescript
rows?: number
```

How many rows a table or a grid has, including the ones that aren't in the tree.

### `cols`

```typescript
cols?: number
```

How many columns a table or a grid has, including the ones that aren't in the tree.

### `row`

```typescript
row?: number
```

The row that a cell is in, counted from 0. `pos` and `level` are counted from 1 instead.

### `col`

```typescript
col?: number
```

The column that a cell is in, counted from 0.

### `live`

```typescript
live?: Live
```

Whether a change to the element is read out when people are somewhere else in the program. Use it for short text that changes now and then, such as "12 results", and not for anything large or fast. See [`Live`](live.md).

A `status` is already polite and an `alert` is already assertive, so they don't need it.

### `selection`

```typescript
selection?: Selection
```

Where the caret is in `value`, or what's selected there. Screen readers use it to follow along as people type and move the caret. See [`Selection`](selection.md).

### `bounds`

```typescript
bounds?: Bounds
```

Where the element is on screen. The terminal can use it to show what a screen reader is reading, and magnifiers can follow it.

Give it to the element that has the focus, and to everything that people can act on or type in. If you know only which row something is on, give the whole row.

See [`Bounds`](bounds.md).

### `labelledBy`

```typescript
labelledBy?: readonly string[]
```

The keys of the elements that name this one, for when its name is already somewhere else on screen.

### `describedBy`

```typescript
describedBy?: readonly string[]
```

The keys of the elements that say more about this one, such as the message that explains what's wrong with a field.

### `controls`

```typescript
controls?: readonly string[]
```

The keys of the elements that this one changes, such as the list that a search field filters.

### `activeDescendant`

```typescript
activeDescendant?: string
```

The key of the current item, while the focus stays on this element. Use it for a search field with a list of results: the focus stays on the field as people type, and this says which result Enter would choose.

It counts only on the element that has the focus. Leave it out when there's no current item, for example because nothing matches.

### `children`

```typescript
children?: readonly Element[]
```

What's inside the element, in the order that people should read it. One element can hold up to 2000, and elements can be up to 64 levels deep.
