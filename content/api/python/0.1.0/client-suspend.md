# `Client.suspend`

```python
def suspend(self, timeout: float=1.0) -> bool
```

Ends the session before the program hands the terminal to another, such as an editor, or
stops itself (§6.4).

It waits until the terminal has sent its last messages for the session, for up to `timeout`
seconds, and returns whether it has (§6.6). Another thread has to keep passing input to [`Client.feed`](client-feed.md)
until then. A program that reads its input on this thread can pass a `timeout` of 0, and then
read input until [`Client.drained`](client-drained.md) is true.
