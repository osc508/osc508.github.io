# `Client#close`

```ruby
def close: (?timeout: Numeric?) -> bool
```

Ends the session for good. Call it before your program exits, while the terminal is still in raw mode.

The terminal stops showing your program's tree. Without this, its last messages could end up in the shell as if someone had typed them.

## Parameters

- `timeout`: How many seconds to wait for the terminal's last messages. 1 if you leave it out. With 0, it doesn't wait.

## Returns

`true` if the terminal has sent its last messages, or `false` if the time ran out first.

## Example

```ruby
client.close
$stdin.cooked!
```

## Things to know

- The terminal's last messages arrive through [`Client#feed`](client-feed.md), so keep passing input to it from another thread. If your program reads its input on the same thread, pass a `timeout` of 0, and then keep reading input until [`Client#drained?`](client-drained.md) is true.
- Don't call it from a signal handler, because Ruby doesn't allow locks there. Set a flag in the handler, and call this from your main loop.
- If your program is only making way for another one, call [`Client#suspend`](client-suspend.md) instead.

## See also

[`Client#suspend`](client-suspend.md), [`Client#feed`](client-feed.md), [`Client#start`](client-start.md)
