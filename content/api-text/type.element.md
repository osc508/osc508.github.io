One thing on screen, such as a button or an item in a list, and what's inside it. It says what the thing is, what it's called, and what state it's in, which is what a screen reader tells people about it.

:::rust go typescript python ruby
Every field is described below. Fill in the ones that apply and leave out the rest. Most elements need only a key, a role and a label.
:::
:::dotnet
Every property is described below. Set the ones that apply and leave out the rest. Most elements need only a key, a role and a label.
:::
:::java
Every property is described below. Each has a method that sets it and returns the element, and one with the same name that reads it. Set the ones that apply and leave out the rest. Most elements need only a key, a role and a label.
:::
:::c
Make one with {add}, then fill in what applies. Every field is described below. Whatever you don't set is left out, and most elements need only a key, a role and a label.
:::

## Example

A file in a list of 5,000, with only some of them on screen. Users can open it, or move to it, with their screen reader.

@example

## Things to know

- Describe what's on screen, and leave out decoration such as borders, padding and spinners.
- Everything that people can use needs a name.
- Escape sequences don't belong in text. Control characters become spaces, except for line breaks and tabs in a value that can have several lines.
- Text over 1 KiB is cut short, and so is a value over 16 KiB.
:::c
- Text has to be UTF-8. It isn't copied, so it has to last as long as the tree. {text} makes text that does.
:::
:::ruby
- Text can be in any encoding. It's sent as UTF-8, with `�` in place of what can't be read.
- An element can't be changed once it's made. `with` makes a copy with other fields, such as `file.with(selected: false)`.
:::

