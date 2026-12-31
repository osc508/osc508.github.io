# `Client.Announce`

```csharp
public void Announce(string text, Priority priority = Priority.Polite)
```

Asks a screen reader to say something that isn't on screen, such as "Copied to clipboard".

If the message is on screen, don't use this. Put it in the tree as an element with the `status` role, or `alert` if it's urgent. Then people can also go back and read it again.

## Parameters

- `text`: What to say. Keep it short: anything past 1024 bytes is cut off.
- `priority`: `Priority.Polite` waits until the screen reader has finished speaking, and is what you get if you leave it out. `Priority.Assertive` interrupts it, so save that for what can't wait. See [`Priority`](priority.md).



## Example

```csharp
copySelection();
client.Announce("Copied to clipboard");
```

## Things to know

- If nothing is reading trees, it does nothing, so you don't need to check [`Client.Wanted`](client-wanted.md) first.
- The message isn't kept for later. A screen reader that starts afterwards doesn't say it.

## See also

[`Client.Publish`](client-publish.md), [`Priority`](priority.md), [`Element`](element.md)
