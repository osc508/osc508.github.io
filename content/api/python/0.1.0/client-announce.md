# `Client.announce`

```python
def announce(self, text: str, priority: Priority="polite") -> None
```

Asks for something to be said that isn't on screen as an element, such as "Copied to
clipboard" (§4). Where it is on screen, use a `status` element. It does nothing if no one wants
trees.
