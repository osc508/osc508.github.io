## key

A name for the element that people never see or hear. Give it the same key in every tree, so the terminal knows it's the same element. If the key changes, a screen reader can lose its place.

Use something that belongs to the thing itself, such as a file's path, rather than its row on screen. Each key can be in the tree only once. An element without a key, or with one that's already taken, is known by its place in the tree instead.

Focus, actions and relationships between elements all use keys.

## role

What kind of thing it is, such as a button, a checkbox or an item in a list. Screen readers say it after the name, and use it to decide how people can move through it and work with it. See {type.role}.

:::rust go c
An element without one is a `generic`, which screen readers don't mention.
:::

## label

The element's name, which is the first thing people hear about it. Use the words that are on screen, such as "Save" or "notes.txt, modified". Everything that people can use needs one, or a `{.labelled-by}` that points to one.

Leave out what the other fields say. With "Save button", people hear "button" twice.

## value

What the element holds: the text that's in a text field, or the text of a document.

:::rust go typescript python dotnet java ruby
For a number, such as a slider's, use `{.num}` instead.
:::
:::c
For a number, such as a slider's, use {set-number} instead.
:::

:::rust typescript python dotnet java ruby
Give a text field a value even when it's empty. That's how the terminal can tell an empty field from an element that has no value. It matters most for a `combobox`, because one with no value and no `{.selection}` is taken for a menu that people can't type in.
:::
:::go
An empty value is left out, except for elements that people type in: a `textbox`, a `searchbox`, anything with a `Selection`, and anything that accepts `ActionSetValue` and has no `Num`. A `combobox` that people type in needs a `Selection` or `ActionSetValue`, or it's taken for a menu that they can't type in.
:::
:::c
An empty value is left out, except for elements that people type in: a `textbox`, a `searchbox`, anything with a caret, and anything that accepts `OSC508_ACTION_SET_VALUE` and has no number. A `combobox` that people type in needs a caret or `OSC508_ACTION_SET_VALUE`, or it's taken for a menu that they can't type in.
:::

## description

More about the element than its name, such as a hint or a keyboard shortcut. A list's filter or mode goes here too, rather than in `{.label}`, because a label that changes can sound like a different element.

## placeholder

The hint that a text field shows while it's empty, such as "Search files". It doesn't replace a label.

## lang

The language of the element's text, as a tag such as `en` or `pt-BR`, so that it can be read out in the right voice. You only need it where the language is different from the parent element's.

## actions

What people can do to the element through their screen reader or another tool, such as click it or expand it. The terminal offers only what's listed here, so list only what your program handles. See {type.actionname}.

:::rust go python
Actions of your own go in `{.custom-actions}`. `custom` is ignored here.
:::
:::dotnet
Actions of your own go in `{.custom-actions}`. `ActionName.Custom` is ignored here.
:::
:::java
Actions of your own go in `{.custom-actions}`. `ActionName.CUSTOM` is ignored here.
:::
:::ruby
Actions of your own go in `{.custom-actions}`. `:custom` is ignored here.
:::
:::typescript
Actions of your own go in `{.custom-actions}`.
:::
:::c
Combine them with `|`, as in `OSC508_ACTION_CLICK | OSC508_ACTION_FOCUS`. Actions of your own go in `{.custom-actions}`, and `OSC508_ACTION_CUSTOM` is ignored here.
:::

:::go
`ActionSetValue` and `ActionSetSelection` work only if you turn on `TextActions` in the {type.options}.
:::
:::typescript
`set_value` and `set_selection` work only if you turn on `textActions` in the {type.options}.
:::
:::python
`set_value` and `set_selection` work only if you turn on `text_actions` in {new}.
:::
:::dotnet
`ActionName.SetValue` and `ActionName.SetSelection` work only if you turn on `TextActions` on the {type.client}.
:::
:::java
`ActionName.SET_VALUE` and `ActionName.SET_SELECTION` work only if you turn on `textActions` on the {type.client}.
:::
:::ruby
`:set_value` and `:set_selection` work only if you turn on `text_actions` in {new}.
:::
:::c
`OSC508_ACTION_SET_VALUE` and `OSC508_ACTION_SET_SELECTION` work only if you turn on `text_actions` in the {type.options}.
:::

## on-action

What happens when someone acts on the element. {handle} runs it, from the `onAction` in the {type.options}. It's called with the {type.action}, so one function can handle several.

It isn't sent to the terminal. Which actions there are still goes in `{.actions}`.

## custom-actions

Actions that only your program has, such as "Stage file". Assistive technology can list them for people to choose from. At most 16 are sent for one element. See {type.customaction}.

:::c
This points to an array, which isn't copied, so it has to last as long as the tree. Say how many there are in `{.custom-action-count}`.
:::

## custom-action-count

How many actions there are in `{.custom-actions}`.

## selected

Whether it's selected, in a list, a grid, a tree or a set of tabs.

:::rust python
For something that can be selected but isn't, say so with a false value. `None` means that it can't be selected at all.
:::
:::dotnet java
For something that can be selected but isn't, use `false`. `null` means that it can't be selected at all.
:::
:::ruby
For something that can be selected but isn't, use `false`. `nil` means that it can't be selected at all.
:::
:::go
For something that can be selected but isn't, use `False`. `Unset` means that it can't be selected at all. {bool} makes either from a `bool`.
:::
:::typescript
For something that can be selected but isn't, use `false`. Leaving it out means that it can't be selected at all.
:::
:::c
For something that can be selected but isn't, use `OSC508_FALSE`. `OSC508_UNSET` means that it can't be selected at all. {bool} makes either from a condition.
:::

## checked

Whether a checkbox, a switch, a radio button or a menu item is checked. It can also be mixed, for a checkbox that stands for several things when only some of them are checked.

:::rust python
`None` means that it can't be checked at all.
:::
:::dotnet
`null` means that it can't be checked at all. A `bool` works here, and `Checked.Mixed` is for the third state. See {type.checked}.
:::
:::java
`null` means that it can't be checked at all. A `boolean` works here, and `Checked.MIXED` is for the third state. See {type.checked}.
:::
:::ruby
`nil` means that it can't be checked at all. `:mixed` is for the third state.
:::
:::go
`Unset` means that it can't be checked at all. This is the only field that takes `Mixed`.
:::
:::typescript
Leaving it out means that it can't be checked at all.
:::
:::c
`OSC508_UNSET` means that it can't be checked at all. This is the only field that takes `OSC508_MIXED`.
:::

## expanded

Whether it's open, for something that opens and closes, such as a folder in a tree or the list under a search field.

:::rust python
`None` means that it doesn't open or close.
:::
:::dotnet java
`null` means that it doesn't open or close.
:::
:::ruby
`nil` means that it doesn't open or close.
:::
:::go
`Unset` means that it doesn't open or close.
:::
:::typescript
Leaving it out means that it doesn't open or close.
:::
:::c
`OSC508_UNSET` means that it doesn't open or close.
:::

## pressed

Whether a toggle button is on, such as one for bold text.

:::rust python
`None` means that it's an ordinary button.
:::
:::dotnet java
`null` means that it's an ordinary button.
:::
:::ruby
`nil` means that it's an ordinary button.
:::
:::go
`Unset` means that it's an ordinary button.
:::
:::typescript
Leaving it out means that it's an ordinary button.
:::
:::c
`OSC508_UNSET` means that it's an ordinary button.
:::

## has-popup

What it opens, for a button, a menu item or a text field that opens something: a menu, a listbox, a tree, a grid or a dialog. Screen readers say it after the name, so that people know what to expect. See {type.popup}.

Put it on the element that opens it, not on the menu itself. If that's something that closes again, say whether it's open in `{.expanded}`.

:::rust python
`None` means that it doesn't open anything.
:::
:::dotnet java
`null` means that it doesn't open anything.
:::
:::ruby
`nil` means that it doesn't open anything.
:::
:::go
The zero value means that it doesn't open anything.
:::
:::typescript
Leaving it out means that it doesn't open anything.
:::
:::c
0 means that it doesn't open anything.
:::

It's newer than draft 0.3.26 of the spec, so terminals that follow that one ignore it.

## orientation

Which way it runs, if that isn't the usual way for its role, such as a slider that goes up and down. It tells people which arrow keys to press. See {type.orientation}.

- A `slider`, `tablist`, `toolbar`, `menubar` and `separator` are usually horizontal.
- A `scrollbar`, `listbox`, `menu` and `tree` are usually vertical.
- A `radiogroup` has no usual way.

Terminals ignore it on other roles. All four arrow keys should work on a slider, whichever way it runs, with the up and right arrows increasing the value.

:::rust python
`None` means that it runs the usual way.
:::
:::dotnet java
`null` means that it runs the usual way.
:::
:::ruby
`nil` means that it runs the usual way.
:::
:::go
The zero value means that it runs the usual way.
:::
:::typescript
Leaving it out means that it runs the usual way.
:::
:::c
0 means that it runs the usual way.
:::

It's new in draft 0.3.28 of the spec, so terminals that follow an earlier one ignore it.

## busy

Whether what's in it is still loading or changing, such as search results that are still arriving.

## disabled

Whether it's there but can't be used right now, such as a "Save" button when there's nothing to save.

## required

Whether a form field has to be filled in.

## invalid

Whether what's in a form field is wrong, such as a date that doesn't exist. Say what's wrong with it in `{.description}`, or point to the message with `{.described-by}`.

## protected, secret

Whether it holds a secret, such as a password. Its value and caret are never sent, even if you fill them in, and neither is how long the value is.

## multiline

Whether a text field can hold more than one line. If not, line breaks and tabs in its value become spaces. A `document`, a `code` and a `log` can always have several lines.

## multiselectable

Whether people can select more than one thing in this list, grid or tree.

## readonly

Whether people can read the value but not change it.

## num

The value of something that's a number, such as a slider, a progress bar or a spin button.

:::rust python
`None` leaves it out, for progress that can't be measured.
:::
:::dotnet java
`null` leaves it out, for progress that can't be measured.
:::
:::ruby
`nil` leaves it out, for progress that can't be measured.
:::
:::go
It's a pointer, because 0 is a number like any other. `nil` leaves it out, for progress that can't be measured.
:::
:::typescript
Leave it out for progress that can't be measured.
:::

## min

The lowest that `{.num}` can be.

## max

The highest that `{.num}` can be.

## step

How much `{.num}` changes each time someone steps it up or down.

## pos

Its place in its list, counted from 1. Together with `{.size}`, it lets a screen reader say "3 of 50".

You need both when only part of a list is in the tree, because the terminal can't count what isn't there.

## size

How many things are in the list, including the ones that aren't in the tree. For a list of 50,000 with 20 on screen, put those 20 in the tree and give each of them a size of 50,000.

This goes on the items, beside `{.pos}`, not on the list.

## level

How deep it is, counted from 1: a heading's level, or how far into a tree an item is.

## rows

How many rows a table or a grid has, including the ones that aren't in the tree.

## cols

How many columns a table or a grid has, including the ones that aren't in the tree.

## row

The row that a cell is in, counted from 0. `{.pos}` and `{.level}` are counted from 1 instead.

:::go
It's a pointer, because 0 is the first row. `nil` leaves it out.
:::

## col

The column that a cell is in, counted from 0.

:::go
It's a pointer, because 0 is the first column. `nil` leaves it out.
:::

## live

Whether a change to the element is read out when people are somewhere else in the program. Use it for short text that changes now and then, such as "12 results", and not for anything large or fast. See {type.live}.

A `status` is already polite and an `alert` is already assertive, so they don't need it.

## selection

Where the caret is in `{.value}`, or what's selected there. Screen readers use it to follow along as people type and move the caret. See {type.selection}.

## bounds

Where the element is on screen. The terminal can use it to show what a screen reader is reading, and magnifiers can follow it.

Give it to the element that has the focus, and to everything that people can act on or type in. If you know only which row something is on, give the whole row.

See {type.bounds}.

## labelled-by

The keys of the elements that name this one, for when its name is already somewhere else on screen.

:::c
There can be up to four. Leave the rest `NULL`.
:::

## described-by

The keys of the elements that say more about this one, such as the message that explains what's wrong with a field.

:::c
There can be up to four. Leave the rest `NULL`.
:::

## controls

The keys of the elements that this one changes, such as the list that a search field filters.

:::c
There can be up to four. Leave the rest `NULL`.
:::

## active-descendant

The key of the current item, while the focus stays on this element. Use it for a search field with a list of results: the focus stays on the field as people type, and this says which result Enter would choose.

It counts only on the element that has the focus. Leave it out when there's no current item, for example because nothing matches.

## children

What's inside the element, in the order that people should read it. One element can hold up to 2000, and elements can be up to 64 levels deep.

## has

Which of the fields below have been set. The functions that set them keep track of it, so leave it alone.
