# `Client.announce`

```java
public void announce(String text)
public void announce(String text, Priority priority)
```

Asks a screen reader to say something that isn't on screen, such as "Copied to clipboard".

If the message is on screen, don't use this. Put it in the tree as an element with the `status` role, or `alert` if it's urgent. Then people can also go back and read it again.

## Parameters

- `text`: What to say. Keep it short: anything past 1024 bytes is cut off.
- `priority`: `Priority.POLITE` waits until the screen reader has finished speaking, and is what you get if you leave it out. `Priority.ASSERTIVE` interrupts it, so save that for what can't wait. See [`Priority`](priority.md).



## Example

```java
copySelection.run();
client.announce("Copied to clipboard");
```

## Things to know

- If nothing is reading trees, it does nothing, so you don't need to check [`Client.wanted`](client-wanted.md) first.
- The message isn't kept for later. A screen reader that starts afterwards doesn't say it.

## See also

[`Client.publish`](client-publish.md), [`Priority`](priority.md), [`Element`](element.md)
