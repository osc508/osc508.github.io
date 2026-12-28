# `Client.start`

```python
def start(self) -> None
```

Asks the terminal whether it supports OSC 508. It doesn't wait for the answer, which arrives through [`Client.feed`](client-feed.md).

If the answer is yes, the session starts by itself, and [`Client.wanted`](client-wanted.md) becomes true once something wants to read your program's tree. If it's no, the client stays quiet.

Call it once the terminal is in raw mode. Otherwise the answer can show up on the screen as if someone had typed it.

## Example

```python
tty.setraw(sys.stdin)
client.start()
```

## Things to know

- Only the first call does anything.

## See also

[`Client()`](client-new.md), [`Client.feed`](client-feed.md), [`Client.supported`](client-supported.md), [`Client.close`](client-close.md)
