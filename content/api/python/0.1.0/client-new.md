# `Client()`

```python
Client(name: str, write: Callable[[str], object], *, on_demand: Callable[[], object] | None=None, on_action: Callable[[Action], object] | None=None, text_actions: bool=False)
```

## Parameters

- `name`: The program's display name.
- `write`: Writes to the terminal. Each call is one or more whole sequences, and has to stay whole among the program's own output. Other output can go between calls.
- `on_demand`: Called when the terminal starts wanting trees, or needs a whole one again. Draw a frame and publish its tree.
- `on_action`: Called when a consumer acts on an element. Without it, the terminal isn't told that actions are welcome.
- `text_actions`: The program's input parser skips OSC sequences it doesn't know. If not, text actions aren't asked for (§9.3).
