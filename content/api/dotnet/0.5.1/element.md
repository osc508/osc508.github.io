# `Element`

```csharp
public sealed class Element(Role role, string? key = null)
{
    public Role Role { get; set; }
    public string? Key { get; set; }
    public string? Label { get; set; }
    public string? Value { get; set; }
    public string? Description { get; set; }
    public string? Placeholder { get; set; }
    public string? Lang { get; set; }
    public IReadOnlyList<ActionName> Actions { get; set; }
    public IReadOnlyList<CustomAction> CustomActions { get; set; }
    public bool? Selected { get; set; }
    public Checked? Checked { get; set; }
    public bool? Expanded { get; set; }
    public bool? Pressed { get; set; }
    public Popup? HasPopup { get; set; }
    public Orientation? Orientation { get; set; }
    public bool Busy { get; set; }
    public bool Disabled { get; set; }
    public bool Required { get; set; }
    public bool Invalid { get; set; }
    public bool Secret { get; set; }
    public bool Multiline { get; set; }
    public bool Multiselectable { get; set; }
    public bool ReadOnly { get; set; }
    public double? Num { get; set; }
    public double? Min { get; set; }
    public double? Max { get; set; }
    public double? Step { get; set; }
    public int? Pos { get; set; }
    public int? Size { get; set; }
    public int? Level { get; set; }
    public int? Rows { get; set; }
    public int? Cols { get; set; }
    public int? Row { get; set; }
    public int? Col { get; set; }
    public Live? Live { get; set; }
    public Selection? Selection { get; set; }
    public Bounds? Bounds { get; set; }
    public IReadOnlyList<string> LabelledBy { get; set; }
    public IReadOnlyList<string> DescribedBy { get; set; }
    public IReadOnlyList<string> Controls { get; set; }
    public string? ActiveDescendant { get; set; }
    public IReadOnlyList<Element> Children { get; set; }
}
```

One thing on screen, such as a button or an item in a list, and what's inside it. It says what the thing is, what it's called, and what state it's in, which is what a screen reader tells people about it.

Every property is described below. Set the ones that apply and leave out the rest. Most elements need only a key, a role and a label.

## Example

A file in a list of 5,000, with only some of them on screen. Users can open it, or move to it, with their screen reader.

```csharp
var file = new Element(Role.Option, key: "file:Program.cs")
{
    Label = "Program.cs, modified",
    Selected = true,
    Pos = 212,
    Size = 5000,
    Actions = [ActionName.Focus, ActionName.Click],
    Bounds = new Bounds(Col: 0, Row: 4, Cols: 80, Rows: 1),
};
```

## Things to know

- Describe what's on screen, and leave out decoration such as borders, padding and spinners.
- Everything that people can use needs a name.
- Escape sequences don't belong in text. Control characters become spaces, except for line breaks and tabs in a value that can have several lines.
- Text over 1 KiB is cut short, and so is a value over 16 KiB.

## Properties

### `Role`

```csharp
public Role Role { get; set; }
```

What kind of thing it is, such as a button, a checkbox or an item in a list. Screen readers say it after the name, and use it to decide how people can move through it and work with it. See [`Role`](role.md).

### `Key`

```csharp
public string? Key { get; set; }
```

A name for the element that people never see or hear. Give it the same key in every tree, so the terminal knows it's the same element. If the key changes, a screen reader can lose its place.

Use something that belongs to the thing itself, such as a file's path, rather than its row on screen. Each key can be in the tree only once. An element without a key, or with one that's already taken, is known by its place in the tree instead.

Focus, actions and relationships between elements all use keys.

### `Label`

```csharp
public string? Label { get; set; }
```

The element's name, which is the first thing people hear about it. Use the words that are on screen, such as "Save" or "notes.txt, modified". Everything that people can use needs one, or a `LabelledBy` that points to one.

Leave out what the other fields say. With "Save button", people hear "button" twice.

### `Value`

```csharp
public string? Value { get; set; }
```

What the element holds: the text that's in a text field, or the text of a document.

For a number, such as a slider's, use `Num` instead.

Give a text field a value even when it's empty. That's how the terminal can tell an empty field from an element that has no value. It matters most for a `combobox`, because one with no value and no `Selection` is taken for a menu that people can't type in.

### `Description`

```csharp
public string? Description { get; set; }
```

More about the element than its name, such as a hint or a keyboard shortcut. A list's filter or mode goes here too, rather than in `Label`, because a label that changes can sound like a different element.

### `Placeholder`

```csharp
public string? Placeholder { get; set; }
```

The hint that a text field shows while it's empty, such as "Search files". It doesn't replace a label.

### `Lang`

```csharp
public string? Lang { get; set; }
```

The language of the element's text, as a tag such as `en` or `pt-BR`, so that it can be read out in the right voice. You only need it where the language is different from the parent element's.

### `Actions`

```csharp
public IReadOnlyList<ActionName> Actions { get; set; }
```

What people can do to the element through their screen reader or another tool, such as click it or expand it. The terminal offers only what's listed here, so list only what your program handles. See [`ActionName`](actionname.md).

Actions of your own go in `CustomActions`. `ActionName.Custom` is ignored here.

`ActionName.SetValue` and `ActionName.SetSelection` work only if you turn on `TextActions` on the [`Client`](client.md).

### `CustomActions`

```csharp
public IReadOnlyList<CustomAction> CustomActions { get; set; }
```

Actions that only your program has, such as "Stage file". Assistive technology can list them for people to choose from. At most 16 are sent for one element. See [`CustomAction`](customaction.md).

### `Selected`

```csharp
public bool? Selected { get; set; }
```

Whether it's selected, in a list, a grid, a tree or a set of tabs.

For something that can be selected but isn't, use `false`. `null` means that it can't be selected at all.

### `Checked`

```csharp
public Checked? Checked { get; set; }
```

Whether a checkbox, a switch, a radio button or a menu item is checked. It can also be mixed, for a checkbox that stands for several things when only some of them are checked.

`null` means that it can't be checked at all. A `bool` works here, and `Checked.Mixed` is for the third state. See [`Checked`](checked.md).

### `Expanded`

```csharp
public bool? Expanded { get; set; }
```

Whether it's open, for something that opens and closes, such as a folder in a tree or the list under a search field.

`null` means that it doesn't open or close.

### `Pressed`

```csharp
public bool? Pressed { get; set; }
```

Whether a toggle button is on, such as one for bold text.

`null` means that it's an ordinary button.

### `HasPopup`

```csharp
public Popup? HasPopup { get; set; }
```

What it opens, for a button, a menu item or a text field that opens something: a menu, a listbox, a tree, a grid or a dialog. Screen readers say it after the name, so that people know what to expect. See [`Popup`](popup.md).

Put it on the element that opens it, not on the menu itself. If that's something that closes again, say whether it's open in `Expanded`.

`null` means that it doesn't open anything.

It's newer than draft 0.3.26 of the spec, so terminals that follow that one ignore it.

### `Orientation`

```csharp
public Orientation? Orientation { get; set; }
```

Which way it runs, if that isn't the usual way for its role, such as a slider that goes up and down. It tells people which arrow keys to press. See [`Orientation`](orientation.md).

- A `slider`, `tablist`, `toolbar`, `menubar` and `separator` are usually horizontal.
- A `scrollbar`, `listbox`, `menu` and `tree` are usually vertical.
- A `radiogroup` has no usual way.

Terminals ignore it on other roles. All four arrow keys should work on a slider, whichever way it runs, with the up and right arrows increasing the value.

`null` means that it runs the usual way.

It's new in draft 0.3.28 of the spec, so terminals that follow an earlier one ignore it.

### `Busy`

```csharp
public bool Busy { get; set; }
```

Whether what's in it is still loading or changing, such as search results that are still arriving.

### `Disabled`

```csharp
public bool Disabled { get; set; }
```

Whether it's there but can't be used right now, such as a "Save" button when there's nothing to save.

### `Required`

```csharp
public bool Required { get; set; }
```

Whether a form field has to be filled in.

### `Invalid`

```csharp
public bool Invalid { get; set; }
```

Whether what's in a form field is wrong, such as a date that doesn't exist. Say what's wrong with it in `Description`, or point to the message with `DescribedBy`.

### `Secret`

```csharp
public bool Secret { get; set; }
```

Whether it holds a secret, such as a password. Its value and caret are never sent, even if you fill them in, and neither is how long the value is.

### `Multiline`

```csharp
public bool Multiline { get; set; }
```

Whether a text field can hold more than one line. If not, line breaks and tabs in its value become spaces. A `document`, a `code` and a `log` can always have several lines.

### `Multiselectable`

```csharp
public bool Multiselectable { get; set; }
```

Whether people can select more than one thing in this list, grid or tree.

### `ReadOnly`

```csharp
public bool ReadOnly { get; set; }
```

Whether people can read the value but not change it.

### `Num`

```csharp
public double? Num { get; set; }
```

The value of something that's a number, such as a slider, a progress bar or a spin button.

`null` leaves it out, for progress that can't be measured.

### `Min`

```csharp
public double? Min { get; set; }
```

The lowest that `Num` can be.

### `Max`

```csharp
public double? Max { get; set; }
```

The highest that `Num` can be.

### `Step`

```csharp
public double? Step { get; set; }
```

How much `Num` changes each time someone steps it up or down.

### `Pos`

```csharp
public int? Pos { get; set; }
```

Its place in its list, counted from 1. Together with `Size`, it lets a screen reader say "3 of 50".

You need both when only part of a list is in the tree, because the terminal can't count what isn't there.

### `Size`

```csharp
public int? Size { get; set; }
```

How many things are in the list, including the ones that aren't in the tree. For a list of 50,000 with 20 on screen, put those 20 in the tree and give each of them a size of 50,000.

This goes on the items, beside `Pos`, not on the list.

### `Level`

```csharp
public int? Level { get; set; }
```

How deep it is, counted from 1: a heading's level, or how far into a tree an item is.

### `Rows`

```csharp
public int? Rows { get; set; }
```

How many rows a table or a grid has, including the ones that aren't in the tree.

### `Cols`

```csharp
public int? Cols { get; set; }
```

How many columns a table or a grid has, including the ones that aren't in the tree.

### `Row`

```csharp
public int? Row { get; set; }
```

The row that a cell is in, counted from 0. `Pos` and `Level` are counted from 1 instead.

### `Col`

```csharp
public int? Col { get; set; }
```

The column that a cell is in, counted from 0.

### `Live`

```csharp
public Live? Live { get; set; }
```

Whether a change to the element is read out when people are somewhere else in the program. Use it for short text that changes now and then, such as "12 results", and not for anything large or fast. See [`Live`](live.md).

A `status` is already polite and an `alert` is already assertive, so they don't need it.

### `Selection`

```csharp
public Selection? Selection { get; set; }
```

Where the caret is in `Value`, or what's selected there. Screen readers use it to follow along as people type and move the caret. See [`Selection`](selection.md).

### `Bounds`

```csharp
public Bounds? Bounds { get; set; }
```

Where the element is on screen. The terminal can use it to show what a screen reader is reading, and magnifiers can follow it.

Give it to the element that has the focus, and to everything that people can act on or type in. If you know only which row something is on, give the whole row.

See [`Bounds`](bounds.md).

### `LabelledBy`

```csharp
public IReadOnlyList<string> LabelledBy { get; set; }
```

The keys of the elements that name this one, for when its name is already somewhere else on screen.

### `DescribedBy`

```csharp
public IReadOnlyList<string> DescribedBy { get; set; }
```

The keys of the elements that say more about this one, such as the message that explains what's wrong with a field.

### `Controls`

```csharp
public IReadOnlyList<string> Controls { get; set; }
```

The keys of the elements that this one changes, such as the list that a search field filters.

### `ActiveDescendant`

```csharp
public string? ActiveDescendant { get; set; }
```

The key of the current item, while the focus stays on this element. Use it for a search field with a list of results: the focus stays on the field as people type, and this says which result Enter would choose.

It counts only on the element that has the focus. Leave it out when there's no current item, for example because nothing matches.

### `Children`

```csharp
public IReadOnlyList<Element> Children { get; set; }
```

What's inside the element, in the order that people should read it. One element can hold up to 2000, and elements can be up to 64 levels deep.
