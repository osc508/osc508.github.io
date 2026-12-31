# `osc508_utf8`

```c
char *osc508_utf8(const char *text);
```

Makes a copy of text in UTF-8, from the encoding of the person's locale.

Everything that you give this library has to be UTF-8. Most people's text is already, but a program that also runs in other locales can have text that isn't.

## Returns

The copy, which you free, or `NULL` if there was no memory for it. What isn't text becomes `U+FFFD`.

## Things to know

- Your program has to call `setlocale(LC_ALL, "")` first, as programs that use ncurses do.

## See also

[`osc508_one_line`](osc508_one_line.md), [`osc508_text`](osc508_text.md), [`osc508_element`](osc508_element.md)
