# `Client.close`

```java
public void close()
public boolean close(Duration timeout)
```

Ends the session for good. Call it before your program exits, while the terminal is still in raw mode.

The terminal stops showing your program's tree. Without this, its last messages could end up in the shell as if someone had typed them.

## Parameters

- `timeout`: How long to wait for the terminal's last messages. A second if you leave it out. With `Duration.ZERO`, it doesn't wait.

## Returns

With a `timeout`, `true` if the terminal has sent its last messages, or `false` if the time ran out first. Without one, nothing.

## Example

```java
client.close();
restoreTerminal.run();
```

## Things to know

- The terminal's last messages arrive through [`Client.feed`](client-feed.md), so keep passing input to it from another thread. If your program reads its input on the same thread, pass `Duration.ZERO`, and then keep reading input until [`Client.drained`](client-drained.md) is true.
- A `try` statement with the client as its resource closes it too. It waits for up to a second.
- If your program is only making way for another one, call [`Client.suspend`](client-suspend.md) instead.

## See also

[`Client.suspend`](client-suspend.md), [`Client.feed`](client-feed.md), [`Client.start`](client-start.md)
