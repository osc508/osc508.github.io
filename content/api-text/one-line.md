Makes text fit for a label: one line, with only the words in it.

Text that a program draws often has more in it than words. This takes out colors and other escape sequences, box drawing and block characters, the frames of a spinner, and the spaces and line breaks that line things up. For example, `main.rs   │   3 kB` becomes `main.rs 3 kB`.

:::c
It changes the text in place, and needs no memory. The text has to be UTF-8, which {utf8} can make.

:::
## Returns

:::rust go typescript python dotnet java ruby
The text as one line. It's empty if there were no words.
:::
:::c
The same `text`, so you can use it in place. It's empty if there were no words.
:::

## Things to know

- The library doesn't do this to labels by itself, because spaces and line breaks can mean something. Don't use it for code, or for a document's text.
- Icons and emoji stay, and screen readers read them out by name. If an icon means something, such as that a file has changed, say that in words instead.

## See also

{split-text}, {type.element}
