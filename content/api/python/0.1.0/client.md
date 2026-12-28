# `Client`

```python
class Client
```

A program's side of a session.

Every method can be called from any thread. Callbacks run on the thread that called [`Client.feed`](client-feed.md).
