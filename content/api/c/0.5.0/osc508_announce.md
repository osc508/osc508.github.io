# `osc508_announce`

```c
enum osc508_error osc508_announce(struct osc508_client *, const char *text,
				   enum osc508_priority);
```

Asks a screen reader to say something that isn't on screen, such as "Copied to clipboard".

If the message is on screen, don't use this. Put it in the tree as an element with the `status` role, or `alert` if it's urgent. Then people can also go back and read it again.

## Parameters

- `text`: What to say. Keep it short: anything past 1024 bytes is cut off.
- `priority`: `OSC508_PRIORITY_POLITE` waits until the screen reader has finished speaking. `OSC508_PRIORITY_ASSERTIVE` interrupts it, so save that for what can't wait. See [`osc508_priority`](osc508_priority.md).

## Returns

`OSC508_OK`, or an [`osc508_error`](osc508_error.md) if there was no memory for the message or the terminal can't be written to.

## Example

```c
copy_selection();
osc508_announce(client, "Copied to clipboard", OSC508_PRIORITY_POLITE);
```

## Things to know

- If nothing is reading trees, it does nothing, so you don't need to check [`osc508_wanted`](osc508_wanted.md) first.
- The message isn't kept for later. A screen reader that starts afterwards doesn't say it.

## See also

[`osc508_publish`](osc508_publish.md), [`osc508_priority`](osc508_priority.md), [`osc508_element`](osc508_element.md)
