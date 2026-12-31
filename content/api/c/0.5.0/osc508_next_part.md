# `osc508_next_part`

```c
int osc508_next_part(const char **text, char part[OSC508_PART_SIZE]);
```

Splits long text into parts that each fit into one label or one announcement.

A label and an announcement can hold 1024 bytes, and the rest is cut off. A long answer from a chat program, for example, needs one element or announcement for each part.

Each call gives you one part. Call it until there are none left.

## Parameters

- `text`: A pointer to the text, which this moves past the part that it gave you.
- `part`: Where to write the part, with a zero byte at the end.

## Returns

1 if there was a part, or 0 if there are none left.

## Example

```c
char part[OSC508_PART_SIZE];

while (osc508_next_part(&answer, part))
	osc508_announce(client, part, OSC508_PRIORITY_POLITE);
```

## Things to know

- It splits at the end of a line or between words if it can, and never in the middle of a character. The spaces where it splits are dropped.
- An element's value can be longer than a label. Text that people read through, such as a file, belongs in the value of a `document`.

## See also

[`osc508_one_line`](osc508_one_line.md), [`osc508_announce`](osc508_announce.md), [`osc508_element`](osc508_element.md)
