# `LabelText.Split`

```csharp
public static IReadOnlyList<string> Split(string text)
```

Splits long text into parts that each fit into one label or one announcement.

A label and an announcement can hold 1024 bytes, and the rest is cut off. A long answer from a chat program, for example, needs one element or announcement for each part.

## Returns

The parts, in order. Text that fits is one part, and empty text has none.

## Example

```csharp
foreach (var part in LabelText.Split(answer)) client.Announce(part);
```

## Things to know

- It splits at the end of a line or between words if it can, and never in the middle of a character. The spaces where it splits are dropped.
- An element's value can be longer than a label. Text that people read through, such as a file, belongs in the value of a `document`.

## See also

[`LabelText.OneLine`](labeltext-oneline.md), [`Client.Announce`](client-announce.md), [`Element`](element.md)
