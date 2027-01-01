# `LabelText.OneLine`

```csharp
public static string OneLine(string text)
```

Makes text fit for a label: one line, with only the words in it.

Text that a program draws often has more in it than words. This takes out colors and other escape sequences, box drawing and block characters, the frames of a spinner, and the spaces and line breaks that line things up. For example, `main.rs   │   3 kB` becomes `main.rs 3 kB`.

## Returns

The text as one line. It's empty if there were no words.

## Things to know

- The library doesn't do this to labels by itself, because spaces and line breaks can mean something. Don't use it for code, or for a document's text.
- Icons and emoji stay, and screen readers read them out by name. If an icon means something, such as that a file has changed, say that in words instead.

## See also

[`LabelText.Split`](labeltext-split.md), [`Element`](element.md)
