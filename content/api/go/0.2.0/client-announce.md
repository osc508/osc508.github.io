# `Client.Announce`

```go
func (c *Client) Announce(text string, priority Priority) error
```

Asks a screen reader to say something that isn't on screen, such as "Copied to clipboard".

If the message is on screen, don't use this. Put it in the tree as an element with the `status` role, or `alert` if it's urgent. Then people can also go back and read it again.

## Parameters

- `text`: What to say. Keep it short: anything past 1024 bytes is cut off.
- `priority`: `PriorityPolite` waits until the screen reader has finished speaking. `PriorityAssertive` interrupts it, so save that for what can't wait. See [`Priority`](priority.md).

## Returns

`nil`, or the error from the `io.Writer` you gave [`New`](new.md).

## Example

```go
copySelection()
err := client.Announce("Copied to clipboard", osc508.PriorityPolite)
```

## Things to know

- If nothing is reading trees, it does nothing, so you don't need to check [`Client.Wanted`](client-wanted.md) first.
- The message isn't kept for later. A screen reader that starts afterwards doesn't say it.

## See also

[`Client.Publish`](client-publish.md), [`Priority`](priority.md), [`Element`](element.md)
