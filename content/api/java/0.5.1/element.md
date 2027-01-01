# `Element`

```java
public final class Element {
    public Element(Role role)
    public Element(Role role, @Nullable String key)
    public Element role(Role role)
    public Element key(@Nullable String key)
    public Element label(@Nullable String label)
    public Element value(@Nullable String value)
    public Element description(@Nullable String description)
    public Element placeholder(@Nullable String placeholder)
    public Element lang(@Nullable String lang)
    public Element actions(ActionName... actions)
    public Element actions(Collection<ActionName> actions)
    public Element customActions(CustomAction... customActions)
    public Element customActions(Collection<CustomAction> customActions)
    public Element selected(@Nullable Boolean selected)
    public Element checked(boolean checked)
    public Element checked(@Nullable Checked checked)
    public Element expanded(@Nullable Boolean expanded)
    public Element pressed(@Nullable Boolean pressed)
    public Element hasPopup(@Nullable Popup hasPopup)
    public Element orientation(@Nullable Orientation orientation)
    public Element busy(boolean busy)
    public Element disabled(boolean disabled)
    public Element required(boolean required)
    public Element invalid(boolean invalid)
    public Element secret(boolean secret)
    public Element multiline(boolean multiline)
    public Element multiselectable(boolean multiselectable)
    public Element readOnly(boolean readOnly)
    public Element num(@Nullable Number num)
    public Element min(@Nullable Number min)
    public Element max(@Nullable Number max)
    public Element step(@Nullable Number step)
    public Element pos(@Nullable Integer pos)
    public Element size(@Nullable Integer size)
    public Element level(@Nullable Integer level)
    public Element rows(@Nullable Integer rows)
    public Element cols(@Nullable Integer cols)
    public Element row(@Nullable Integer row)
    public Element col(@Nullable Integer col)
    public Element live(@Nullable Live live)
    public Element selection(@Nullable Selection selection)
    public Element bounds(@Nullable Bounds bounds)
    public Element labelledBy(String... labelledBy)
    public Element labelledBy(Collection<String> labelledBy)
    public Element describedBy(String... describedBy)
    public Element describedBy(Collection<String> describedBy)
    public Element controls(String... controls)
    public Element controls(Collection<String> controls)
    public Element activeDescendant(@Nullable String activeDescendant)
    public Element children(Element... children)
    public Element children(Collection<Element> children)
}
```

One thing on screen, such as a button or an item in a list, and what's inside it. It says what the thing is, what it's called, and what state it's in, which is what a screen reader tells people about it.

Every property is described below. Each has a method that sets it and returns the element, and one with the same name that reads it. Set the ones that apply and leave out the rest. Most elements need only a key, a role and a label.

## Example

A file in a list of 5,000, with only some of them on screen. Users can open it, or move to it, with their screen reader.

```java
Element file = new Element(Role.OPTION, "file:Main.java")
        .label("Main.java, modified")
        .selected(true)
        .pos(212)
        .size(5000)
        .actions(ActionName.FOCUS, ActionName.CLICK)
        .bounds(new Bounds(0, 4, 80, 1)); // column, row, columns, rows
```

## Things to know

- Describe what's on screen, and leave out decoration such as borders, padding and spinners.
- Everything that people can use needs a name.
- Escape sequences don't belong in text. Control characters become spaces, except for line breaks and tabs in a value that can have several lines.
- Text over 1 KiB is cut short, and so is a value over 16 KiB.

## Properties

### `role`

```java
public Element role(Role role)
public Role role()
```

What kind of thing it is, such as a button, a checkbox or an item in a list. Screen readers say it after the name, and use it to decide how people can move through it and work with it. See [`Role`](role.md).

### `key`

```java
public Element key(@Nullable String key)
public @Nullable String key()
```

A name for the element that people never see or hear. Give it the same key in every tree, so the terminal knows it's the same element. If the key changes, a screen reader can lose its place.

Use something that belongs to the thing itself, such as a file's path, rather than its row on screen. Each key can be in the tree only once. An element without a key, or with one that's already taken, is known by its place in the tree instead.

Focus, actions and relationships between elements all use keys.

### `label`

```java
public Element label(@Nullable String label)
public @Nullable String label()
```

The element's name, which is the first thing people hear about it. Use the words that are on screen, such as "Save" or "notes.txt, modified". Everything that people can use needs one, or a `labelledBy` that points to one.

Leave out what the other fields say. With "Save button", people hear "button" twice.

### `value`

```java
public Element value(@Nullable String value)
public @Nullable String value()
```

What the element holds: the text that's in a text field, or the text of a document.

For a number, such as a slider's, use `num` instead.

Give a text field a value even when it's empty. That's how the terminal can tell an empty field from an element that has no value. It matters most for a `combobox`, because one with no value and no `selection` is taken for a menu that people can't type in.

### `description`

```java
public Element description(@Nullable String description)
public @Nullable String description()
```

More about the element than its name, such as a hint or a keyboard shortcut. A list's filter or mode goes here too, rather than in `label`, because a label that changes can sound like a different element.

### `placeholder`

```java
public Element placeholder(@Nullable String placeholder)
public @Nullable String placeholder()
```

The hint that a text field shows while it's empty, such as "Search files". It doesn't replace a label.

### `lang`

```java
public Element lang(@Nullable String lang)
public @Nullable String lang()
```

The language of the element's text, as a tag such as `en` or `pt-BR`, so that it can be read out in the right voice. You only need it where the language is different from the parent element's.

### `actions`

```java
public Element actions(ActionName... actions)
public Element actions(Collection<ActionName> actions)
public List<ActionName> actions()
```

What people can do to the element through their screen reader or another tool, such as click it or expand it. The terminal offers only what's listed here, so list only what your program handles. See [`ActionName`](actionname.md).

Actions of your own go in `customActions`. `ActionName.CUSTOM` is ignored here.

`ActionName.SET_VALUE` and `ActionName.SET_SELECTION` work only if you turn on `textActions` on the [`Client`](client.md).

### `customActions`

```java
public Element customActions(CustomAction... customActions)
public Element customActions(Collection<CustomAction> customActions)
public List<CustomAction> customActions()
```

Actions that only your program has, such as "Stage file". Assistive technology can list them for people to choose from. At most 16 are sent for one element. See [`CustomAction`](customaction.md).

### `selected`

```java
public Element selected(@Nullable Boolean selected)
public @Nullable Boolean selected()
```

Whether it's selected, in a list, a grid, a tree or a set of tabs.

For something that can be selected but isn't, use `false`. `null` means that it can't be selected at all.

### `checked`

```java
public Element checked(boolean checked)
public Element checked(@Nullable Checked checked)
public @Nullable Checked checked()
```

Whether a checkbox, a switch, a radio button or a menu item is checked. It can also be mixed, for a checkbox that stands for several things when only some of them are checked.

`null` means that it can't be checked at all. A `boolean` works here, and `Checked.MIXED` is for the third state. See [`Checked`](checked.md).

### `expanded`

```java
public Element expanded(@Nullable Boolean expanded)
public @Nullable Boolean expanded()
```

Whether it's open, for something that opens and closes, such as a folder in a tree or the list under a search field.

`null` means that it doesn't open or close.

### `pressed`

```java
public Element pressed(@Nullable Boolean pressed)
public @Nullable Boolean pressed()
```

Whether a toggle button is on, such as one for bold text.

`null` means that it's an ordinary button.

### `hasPopup`

```java
public Element hasPopup(@Nullable Popup hasPopup)
public @Nullable Popup hasPopup()
```

What it opens, for a button, a menu item or a text field that opens something: a menu, a listbox, a tree, a grid or a dialog. Screen readers say it after the name, so that people know what to expect. See [`Popup`](popup.md).

Put it on the element that opens it, not on the menu itself. If that's something that closes again, say whether it's open in `expanded`.

`null` means that it doesn't open anything.

It's newer than draft 0.3.26 of the spec, so terminals that follow that one ignore it.

### `orientation`

```java
public Element orientation(@Nullable Orientation orientation)
public @Nullable Orientation orientation()
```

Which way it runs, if that isn't the usual way for its role, such as a slider that goes up and down. It tells people which arrow keys to press. See [`Orientation`](orientation.md).

- A `slider`, `tablist`, `toolbar`, `menubar` and `separator` are usually horizontal.
- A `scrollbar`, `listbox`, `menu` and `tree` are usually vertical.
- A `radiogroup` has no usual way.

Terminals ignore it on other roles. All four arrow keys should work on a slider, whichever way it runs, with the up and right arrows increasing the value.

`null` means that it runs the usual way.

It's new in draft 0.3.28 of the spec, so terminals that follow an earlier one ignore it.

### `busy`

```java
public Element busy(boolean busy)
public boolean busy()
```

Whether what's in it is still loading or changing, such as search results that are still arriving.

### `disabled`

```java
public Element disabled(boolean disabled)
public boolean disabled()
```

Whether it's there but can't be used right now, such as a "Save" button when there's nothing to save.

### `required`

```java
public Element required(boolean required)
public boolean required()
```

Whether a form field has to be filled in.

### `invalid`

```java
public Element invalid(boolean invalid)
public boolean invalid()
```

Whether what's in a form field is wrong, such as a date that doesn't exist. Say what's wrong with it in `description`, or point to the message with `describedBy`.

### `secret`

```java
public Element secret(boolean secret)
public boolean secret()
```

Whether it holds a secret, such as a password. Its value and caret are never sent, even if you fill them in, and neither is how long the value is.

### `multiline`

```java
public Element multiline(boolean multiline)
public boolean multiline()
```

Whether a text field can hold more than one line. If not, line breaks and tabs in its value become spaces. A `document`, a `code` and a `log` can always have several lines.

### `multiselectable`

```java
public Element multiselectable(boolean multiselectable)
public boolean multiselectable()
```

Whether people can select more than one thing in this list, grid or tree.

### `readOnly`

```java
public Element readOnly(boolean readOnly)
public boolean readOnly()
```

Whether people can read the value but not change it.

### `num`

```java
public Element num(@Nullable Number num)
public @Nullable Double num()
```

The value of something that's a number, such as a slider, a progress bar or a spin button.

`null` leaves it out, for progress that can't be measured.

### `min`

```java
public Element min(@Nullable Number min)
public @Nullable Double min()
```

The lowest that `num` can be.

### `max`

```java
public Element max(@Nullable Number max)
public @Nullable Double max()
```

The highest that `num` can be.

### `step`

```java
public Element step(@Nullable Number step)
public @Nullable Double step()
```

How much `num` changes each time someone steps it up or down.

### `pos`

```java
public Element pos(@Nullable Integer pos)
public @Nullable Integer pos()
```

Its place in its list, counted from 1. Together with `size`, it lets a screen reader say "3 of 50".

You need both when only part of a list is in the tree, because the terminal can't count what isn't there.

### `size`

```java
public Element size(@Nullable Integer size)
public @Nullable Integer size()
```

How many things are in the list, including the ones that aren't in the tree. For a list of 50,000 with 20 on screen, put those 20 in the tree and give each of them a size of 50,000.

This goes on the items, beside `pos`, not on the list.

### `level`

```java
public Element level(@Nullable Integer level)
public @Nullable Integer level()
```

How deep it is, counted from 1: a heading's level, or how far into a tree an item is.

### `rows`

```java
public Element rows(@Nullable Integer rows)
public @Nullable Integer rows()
```

How many rows a table or a grid has, including the ones that aren't in the tree.

### `cols`

```java
public Element cols(@Nullable Integer cols)
public @Nullable Integer cols()
```

How many columns a table or a grid has, including the ones that aren't in the tree.

### `row`

```java
public Element row(@Nullable Integer row)
public @Nullable Integer row()
```

The row that a cell is in, counted from 0. `pos` and `level` are counted from 1 instead.

### `col`

```java
public Element col(@Nullable Integer col)
public @Nullable Integer col()
```

The column that a cell is in, counted from 0.

### `live`

```java
public Element live(@Nullable Live live)
public @Nullable Live live()
```

Whether a change to the element is read out when people are somewhere else in the program. Use it for short text that changes now and then, such as "12 results", and not for anything large or fast. See [`Live`](live.md).

A `status` is already polite and an `alert` is already assertive, so they don't need it.

### `selection`

```java
public Element selection(@Nullable Selection selection)
public @Nullable Selection selection()
```

Where the caret is in `value`, or what's selected there. Screen readers use it to follow along as people type and move the caret. See [`Selection`](selection.md).

### `bounds`

```java
public Element bounds(@Nullable Bounds bounds)
public @Nullable Bounds bounds()
```

Where the element is on screen. The terminal can use it to show what a screen reader is reading, and magnifiers can follow it.

Give it to the element that has the focus, and to everything that people can act on or type in. If you know only which row something is on, give the whole row.

See [`Bounds`](bounds.md).

### `labelledBy`

```java
public Element labelledBy(String... labelledBy)
public Element labelledBy(Collection<String> labelledBy)
public List<String> labelledBy()
```

The keys of the elements that name this one, for when its name is already somewhere else on screen.

### `describedBy`

```java
public Element describedBy(String... describedBy)
public Element describedBy(Collection<String> describedBy)
public List<String> describedBy()
```

The keys of the elements that say more about this one, such as the message that explains what's wrong with a field.

### `controls`

```java
public Element controls(String... controls)
public Element controls(Collection<String> controls)
public List<String> controls()
```

The keys of the elements that this one changes, such as the list that a search field filters.

### `activeDescendant`

```java
public Element activeDescendant(@Nullable String activeDescendant)
public @Nullable String activeDescendant()
```

The key of the current item, while the focus stays on this element. Use it for a search field with a list of results: the focus stays on the field as people type, and this says which result Enter would choose.

It counts only on the element that has the focus. Leave it out when there's no current item, for example because nothing matches.

### `children`

```java
public Element children(Element... children)
public Element children(Collection<Element> children)
public List<Element> children()
```

What's inside the element, in the order that people should read it. One element can hold up to 2000, and elements can be up to 64 levels deep.
