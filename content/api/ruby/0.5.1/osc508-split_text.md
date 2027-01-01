# `OSC508.split_text`

```ruby
def self.split_text: (String text) -> Array[String]
```

Splits long text into parts that each fit into one label or one announcement.

A label and an announcement can hold 1024 bytes, and the rest is cut off. A long answer from a chat program, for example, needs one element or announcement for each part.

## Returns

The parts, in order. Text that fits is one part, and empty text has none.

## Example

```ruby
OSC508.split_text(answer).each { |part| client.announce(part) }
```

## Things to know

- It splits at the end of a line or between words if it can, and never in the middle of a character. The spaces where it splits are dropped.
- An element's value can be longer than a label. Text that people read through, such as a file, belongs in the value of a `document`.

## See also

[`OSC508.one_line`](osc508-one_line.md), [`Client#announce`](client-announce.md), [`Element`](element.md)
