# `Client.Close`

```csharp
public bool Close(TimeSpan? timeout = null)
```

Ends the session for good. Call it before your program exits, while the terminal is still in raw mode.

The terminal stops showing your program's tree. Without this, its last messages could end up in the shell as if someone had typed them.

## Parameters

- `timeout`: How long to wait for the terminal's last messages. A second if you leave it out. With `TimeSpan.Zero`, it doesn't wait.

## Returns

`true` if the terminal has sent its last messages, or `false` if the time ran out first.

## Example

```csharp
client.Close();
restoreTerminal();
```

## Things to know

- The terminal's last messages arrive through [`Client.Feed`](client-feed.md), so keep passing input to it from another thread. If your program reads its input on the same thread, pass `TimeSpan.Zero`, and then keep reading input until [`Client.Drained`](client-drained.md) is true.
- `Dispose` does the same, so a `using` declaration closes the client too. It waits for up to a second.
- If your program is only making way for another one, call [`Client.Suspend`](client-suspend.md) instead.

## See also

[`Client.Suspend`](client-suspend.md), [`Client.Feed`](client-feed.md), [`Client.Start`](client-start.md)
